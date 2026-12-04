import asyncio
import json
from app.services.telemetry import ACTIVE_TTL, TERMINAL_TTL, CHANNEL, outcome_for
from datetime import datetime, timezone
from uuid import UUID, uuid4
from sqlalchemy import select
from app.database.models import Call, CallEvent
from app.services.session_store import CallSessionStore
from app.orchestration.states import CallState, TERMINAL_STATES
from app.orchestration.state_machine import validate_transition
from app.orchestration.event_policy import event_target
from loguru import logger

class CallNotFoundError(Exception):
    pass

class CallManager:
    def __init__(self, db, redis):
        self.db, self.redis = db, redis
        self.sessions = CallSessionStore(redis)

    async def _sync(self, call):
        # Caller holds PostgreSQL row lock. Redis is a best-effort projection.
        try:
            await asyncio.wait_for(self.sessions.create(call.id, {'call_id': str(call.id),
                'phone_number': call.phone_number, 'status': call.status},
                ttl=TERMINAL_TTL if CallState(call.status) in TERMINAL_STATES else ACTIVE_TTL), timeout=2)
        except Exception:
            logger.exception('Redis projection failed for {}', call.id)

    async def _row(self, call_id):
        row = (await self.db.execute(select(Call).where(Call.id == call_id)
            .with_for_update().execution_options(populate_existing=True))).scalar_one_or_none()
        if row is None:
            raise CallNotFoundError(str(call_id))
        return row

    async def _refresh_projection(self, call_id):
        # Re-read committed truth under lock, even after duplicate/retried events.
        async with self.db.begin():
            await self._sync(await self._row(call_id))

    async def create_call(self, phone_number, *, claim_id=None):
        call = Call(id=uuid4(), phone_number=phone_number, claim_id=claim_id, direction='outbound', status=CallState.INITIATED.value)
        async with self.db.begin():
            self.db.add(call)
            await self.db.flush()
            self.db.add(CallEvent(call_id=call.id, event_id=uuid4(), event_type='call_created', payload={'status': call.status}))
        await self._refresh_projection(call.id)
        return call

    @staticmethod
    def _apply(call, target, timestamp):
        call.status = target.value
        if target == CallState.ANSWERED and call.started_at is None:
            call.started_at = timestamp
        if target in TERMINAL_STATES and call.ended_at is None:
            call.ended_at = timestamp
            if call.outcome is None:
                call.outcome = target.value

    async def transition(self, call_id, target, metadata=None):
        async with self.db.begin():
            call = await self._row(call_id)
            current = CallState(call.status)
            validate_transition(current, target)
            if current != target:
                self._apply(call, target, datetime.now(timezone.utc))
                self.db.add(CallEvent(call_id=call_id, event_id=uuid4(), event_type='state_transition', payload={'from': current.value, 'to': target.value, 'metadata': metadata or {}}))
        await self._refresh_projection(call_id)
        if current != target:
            await self._publish({"call_id": str(call_id), "event_type": "state_transition", "status": target.value})
        return {'call_id': str(call_id), 'previous_state': current.value, 'current_state': target.value}

    async def persist_event(self, event):
        call_id, event_id = UUID(event.call_id), UUID(event.event_id)
        async with self.db.begin():
            call = await self._row(call_id)
            existing = (await self.db.execute(select(CallEvent).where(CallEvent.event_id == event_id))).scalar_one_or_none()
            if existing is None:
                current = CallState(call.status)
                target = event_target(current, event.event_type.value)
                previous_outcome = call.outcome
                if target != current:
                    self._apply(call, target, event.timestamp)
                if current not in TERMINAL_STATES:
                    call.outcome = outcome_for(event.event_type.value, event.payload, previous_outcome, target.value) or call.outcome
                self.db.add(CallEvent(call_id=call_id, event_id=event_id, event_type=event.event_type.value,
                    created_at=event.timestamp, payload={**event.payload, '_state_before': current.value, '_state_after': target.value}))
            elif existing.call_id != call_id:
                raise ValueError('Event identity conflict')
        await self._refresh_projection(call_id)
        if existing is None:
            # Publish only metadata, never transcript text or phone numbers.
            await self._publish({'call_id': str(call_id), 'event_id': str(event_id),
                'event_type': event.event_type.value, 'status': target.value,
                'timestamp': event.timestamp.isoformat()})

    async def _publish(self, message):
        try:
            await asyncio.wait_for(self.redis.publish(CHANNEL, json.dumps(message)), timeout=2)
        except Exception:
            logger.exception('Redis notification failed')
