"""Synthetic demo only; conversational confirmation is not identity authentication."""
import asyncio
import re
from uuid import UUID
from sqlalchemy import select
from app.database.models import Call, InsuranceClaim, ClaimFollowup

DEMO_ID = UUID('70000000-0000-4000-8000-000000000001')
STATUSES = {'submitted', 'under_review', 'pending', 'paid', 'denied', 'rejected', 'not_found', 'approved', 'unknown'}
FIELDS = {'representative_name':120, 'reference_number':100, 'processing_timeline':200,
          'denial_reason':1000, 'next_action':1000, 'notes':1000}

def normalize(text):
    return ' '.join(re.findall(r'[a-z0-9]+', text.lower()))

class DemoAuthorization:
    def __init__(self):
        self.confirmed = False
    def observe(self, text):
        if re.fullmatch(r'(?:i am|i m) an authorized demo insurance claims? representative', normalize(text)):
            self.confirmed = True


def validate_followup(args):
    if set(args) - ({'claim_status'} | FIELDS.keys()):
        raise ValueError('Unknown field')
    status = args.get('claim_status')
    if not isinstance(status, str) or status not in STATUSES:
        raise ValueError('Invalid claim status')
    result = {'claim_status': status}
    for key, limit in FIELDS.items():
        value = args.get(key)
        if value is not None:
            if not isinstance(value, str) or not value.strip() or len(value.strip()) > limit:
                raise ValueError('Invalid ' + key)
            value = value.strip()
        result[key] = value
    return result

class FollowupConfirmation:
    """Per-call draft and explicit transcript confirmation; not playback proof."""
    def __init__(self):
        self.values = None
        self.readback = None
        self.readback_seen = False
        self.confirmed = False
        self.attempts = 0

    def stage(self, values):
        self.values = dict(values)
        fields = [f"{key.replace('_', ' ')}: {value.replace('_', ' ')}"
                  for key, value in values.items() if value is not None]
        self.readback = "; ".join(fields) + ". Please say: I confirm the follow up."
        self.readback_seen = self.confirmed = False
        self.attempts = 0
        return self.readback

    def observe_readback(self, text):
        if self.readback and normalize(text) == normalize(self.readback):
            self.readback_seen = True
            self.confirmed = False
            self.attempts = 0

    def observe_recipient(self, text):
        phrase = normalize(text)
        self.confirmed = False
        if not self.readback_seen:
            return
        if phrase in {'i confirm the follow up', 'i confirmed the follow up'}:
            self.confirmed = True
        elif phrase in {'i confirm the follow', 'i confirmed the follow'}:
            self.attempts += 1
        else:
            # Unknown utterances may contain corrections: fail closed.
            self.readback_seen = False

    def recovery(self):
        if not self.readback_seen:
            return 'repeat_readback'
        if self.attempts >= 2:
            return 'repeat_readback'
        return 'wait_for_confirmation'

    def permits(self, values):
        return self.confirmed and self.values == values


class ClaimWorkflow:
    def __init__(self, call_id, session_factory, allowed):
        self.call_id = UUID(str(call_id))
        self.session_factory = session_factory
        self.allowed = allowed
        self.authorization = DemoAuthorization()
        self.confirmation = FollowupConfirmation()
        self.lock = asyncio.Lock()
        self.request_end = None

    async def execute(self, name, args):
        async with self.lock:
            if not self.allowed() or not self.authorization.confirmed:
                return {'ok':False, 'error':'demo_confirmation_required'}
            if name not in {'get_claim_details','stage_claim_followup','save_claim_followup','end_call'}:
                return {'ok':False, 'error':'unknown_tool'}
            if name in {'get_claim_details','end_call'} and args:
                return {'ok':False, 'error':'unexpected_arguments'}
            try:
                values = validate_followup(args) if name in {'stage_claim_followup','save_claim_followup'} else None
            except ValueError:
                return {'ok':False, 'error':'invalid_followup'}
            async with self.session_factory() as db, db.begin():
                call = (await db.execute(select(Call).where(Call.id == self.call_id).with_for_update())).scalar_one_or_none()
                if (call is None or call.direction != 'outbound' or call.claim_id != DEMO_ID
                        or call.status in {'completed','failed','busy','disconnected'}):
                    return {'ok':False, 'error':'claim_unavailable'}
                claim = await db.get(InsuranceClaim, DEMO_ID)
                if (claim is None or claim.payer_phone_number != call.phone_number
                        or claim.claim_number != 'DEMO-CL-001' or not self.allowed()):
                    return {'ok':False, 'error':'claim_unavailable'}
                if name == 'get_claim_details':
                    # Deliberately omit patient/member and tax identifiers.
                    return {'ok':True, 'claim_number':claim.claim_number,
                            'provider_name':claim.provider_name, 'date_of_service':str(claim.date_of_service),
                            'billed_amount':str(claim.billed_amount), 'status':claim.status}
                existing = (await db.execute(select(ClaimFollowup).where(ClaimFollowup.call_id == self.call_id))).scalar_one_or_none()
                if name == 'end_call':
                    if existing is None:
                        return {'ok':False,'error':'followup_not_saved'}
                    if self.request_end is None or not self.allowed():
                        return {'ok':False,'error':'termination_unavailable'}
                    return {'ok':True,'ready_to_end':True}
                if name == 'stage_claim_followup':
                    if existing is not None:
                        return {'ok':False,'error':'followup_already_saved'}
                    return {'ok':True,'readback':self.confirmation.stage(values)}
                if existing is not None:
                    if any(getattr(existing,k) != v for k,v in values.items()):
                        return {'ok':False,'error':'followup_already_saved_with_different_values'}
                    return {'ok':True,'already_saved':True}
                if not self.confirmation.permits(values):
                    return {'ok':False,'error':'followup_confirmation_required',
                            'recovery':self.confirmation.recovery(),
                            'readback':self.confirmation.readback}
                db.add(ClaimFollowup(call_id=self.call_id, **values))
            return {'ok':True,'saved':True}
