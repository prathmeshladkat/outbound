import secrets
from uuid import UUID
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.database.session import get_db
from app.database.models.call import Call, CallEvent
from app.database.models.claim import InsuranceClaim, ClaimFollowup
from app.orchestration.states import TERMINAL_STATES
import os

from fastapi import Request
from pydantic import BaseModel

from app.api.schemas.calls import DialCallRequest
from app.api.routes.calls import execute_dial
from app.orchestration.states import TERMINAL_STATES

def require_dashboard(response: Response, authorization: str = Header(default='')):
    response.headers['Cache-Control'] = 'no-store'
    token = settings.dashboard_access_token
    if not token:
        raise HTTPException(503, 'Dashboard disabled')
    if not secrets.compare_digest(authorization.encode(), ('Bearer ' + token).encode()):
        raise HTTPException(401, 'Invalid dashboard token')


router = APIRouter(prefix='/dashboard', dependencies=[Depends(require_dashboard)])


def serialize_call(row):
    call, number, payer = row
    return dict(id=call.id, claim_number=number, payer_name=payer,
                direction=call.direction, status=call.status, outcome=call.outcome,
                created_at=call.created_at, started_at=call.started_at, ended_at=call.ended_at,
                duration_ms=max(0, int((call.ended_at-call.started_at).total_seconds()*1000))
                if call.started_at and call.ended_at else None)


def call_query():
    return select(Call, InsuranceClaim.claim_number, InsuranceClaim.payer_name).outerjoin(
        InsuranceClaim, Call.claim_id == InsuranceClaim.id)


@router.get('/calls')
async def list_calls(limit: int = Query(25, ge=1, le=100), offset: int = Query(0, ge=0),
                     status: str | None = None, db: AsyncSession = Depends(get_db)):
    query = call_query()
    if status:
        query = query.where(Call.status == status)
    rows = (await db.execute(query.order_by(Call.created_at.desc(), Call.id.desc()).offset(offset).limit(limit+1))).all()
    return {'items': [serialize_call(row) for row in rows[:limit]],
            'next_offset': offset+limit if len(rows)>limit else None}


@router.get('/calls/{call_id}')
async def call_detail(call_id: UUID, db: AsyncSession = Depends(get_db)):
    row = (await db.execute(call_query().where(Call.id == call_id))).one_or_none()
    if row is None:
        raise HTTPException(404, 'Call not found')
    followup = (await db.execute(select(ClaimFollowup).where(ClaimFollowup.call_id == call_id))).scalar_one_or_none()
    return {**serialize_call(row), 'followup': None if followup is None else {
        'claim_status': followup.claim_status, 'representative_name': followup.representative_name,
        'reference_number': followup.reference_number, 'processing_timeline': followup.processing_timeline}}


@router.get('/calls/{call_id}/events')
async def call_events(call_id: UUID, after_id: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=200),
                      db: AsyncSession = Depends(get_db)):
    if await db.get(Call, call_id) is None:
        raise HTTPException(404, 'Call not found')
    rows = (await db.execute(select(CallEvent).where(CallEvent.call_id == call_id, CallEvent.id > after_id)
                            .order_by(CallEvent.id).limit(limit+1))).scalars().all()
    return {'items': [{'id': str(e.id), 'event_type': e.event_type, 'payload': e.payload,
                       'created_at': e.created_at} for e in rows[:limit]],
            'next_after_id': str(rows[limit-1].id) if len(rows)>limit else None}


def serialize_followup(row):
    followup, status, outcome = row
    return dict(id=followup.id, call_id=followup.call_id,
                claim_status=followup.claim_status,
                representative_name=followup.representative_name,
                reference_number=followup.reference_number,
                processing_timeline=followup.processing_timeline,
                created_at=followup.created_at, call_status=status, call_outcome=outcome)


def serialize_claim(row):
    claim, latest_status = row
    return dict(id=claim.id, claim_number=claim.claim_number,
                payer_name=claim.payer_name, provider_name=claim.provider_name,
                date_of_service=claim.date_of_service, billed_amount=str(claim.billed_amount),
                stored_status=claim.status, status=latest_status or claim.status,
                updated_at=claim.updated_at)


def claim_query():
    from sqlalchemy import func
    latest = (select(ClaimFollowup.claim_status).join(Call, Call.id == ClaimFollowup.call_id)
              .where(Call.claim_id == InsuranceClaim.id, Call.status == 'completed',
                     Call.outcome == 'claim_followup_completed')
              .order_by(ClaimFollowup.created_at.desc(), ClaimFollowup.id.desc())
              .limit(1).correlate(InsuranceClaim).scalar_subquery())
    return select(InsuranceClaim, latest), func.coalesce(latest, InsuranceClaim.status)


@router.get('/claims')
async def list_claims(limit: int = Query(25, ge=1, le=100), offset: int = Query(0, ge=0),
                      status: str | None = None, search: str = Query('', max_length=120),
                      db: AsyncSession = Depends(get_db)):
    from sqlalchemy import or_
    query, effective_status = claim_query()
    if status:
        query = query.where(effective_status == status)
    if search.strip():
        term = search.strip()
        query = query.where(or_(InsuranceClaim.claim_number.icontains(term, autoescape=True),
                                InsuranceClaim.payer_name.icontains(term, autoescape=True),
                                InsuranceClaim.provider_name.icontains(term, autoescape=True)))
    rows = (await db.execute(query.order_by(InsuranceClaim.created_at.desc(), InsuranceClaim.id.desc())
                             .offset(offset).limit(limit+1))).all()
    return {'items': [serialize_claim(row) for row in rows[:limit]],
            'next_offset': offset+limit if len(rows)>limit else None}


def followup_query(claim_id):
    return (select(ClaimFollowup, Call.status, Call.outcome).join(Call, Call.id == ClaimFollowup.call_id)
            .where(Call.claim_id == claim_id)
            .order_by(ClaimFollowup.created_at.desc(), ClaimFollowup.id.desc()))


@router.get('/claims/{claim_id}')
async def claim_detail(claim_id: UUID, db: AsyncSession = Depends(get_db)):
    query, _ = claim_query()
    row = (await db.execute(query.where(InsuranceClaim.id == claim_id))).one_or_none()
    if row is None:
        raise HTTPException(404, 'Claim not found')
    latest = (await db.execute(followup_query(claim_id).where(
        Call.status == 'completed', Call.outcome == 'claim_followup_completed').limit(1))).first()
    return {**serialize_claim(row), 'latest_followup': serialize_followup(latest) if latest else None}


@router.get('/claims/{claim_id}/followups')
async def claim_followups(claim_id: UUID, limit: int = Query(25, ge=1, le=100),
                          offset: int = Query(0, ge=0), db: AsyncSession = Depends(get_db)):
    if await db.get(InsuranceClaim, claim_id) is None:
        raise HTTPException(404, 'Claim not found')
    rows = (await db.execute(followup_query(claim_id).offset(offset).limit(limit+1))).all()
    return {'items': [serialize_followup(row) for row in rows[:limit]],
            'next_offset': offset+limit if len(rows)>limit else None}




@router.get("/active-calls")
async def active_calls(
    limit: int = Query(100, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    terminal = [state.value for state in TERMINAL_STATES]

    query = (
        call_query()
        .where(Call.status.not_in(terminal))
        .order_by(
            Call.created_at.desc(),
            Call.id.desc(),
        )
        .limit(limit + 1)
    )

    rows = (await db.execute(query)).all()

    return {
        "items": [
            serialize_call(row)
            for row in rows[:limit]
        ],
        "has_more": len(rows) > limit,
    }




DEMO_CLAIM_ID = UUID(
    "70000000-0000-4000-8000-000000000001"
)


class DashboardDialRequest(BaseModel):
    claim_id: UUID


@router.post("/calls/dial", status_code=202)
async def dashboard_dial(
    body: DashboardDialRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    if os.getenv(
        "DASHBOARD_DIAL_ENABLED", "false"
    ).lower() != "true":
        raise HTTPException(
            403,
            "Dashboard dialing is disabled",
        )

    if body.claim_id != DEMO_CLAIM_ID:
        raise HTTPException(
            422,
            "Only the demo claim can be dialed",
        )

    claim = await db.get(
        InsuranceClaim,
        body.claim_id,
    )

    if claim is None:
        raise HTTPException(
            404,
            "Demo claim not found",
        )

    phone_number = claim.payer_phone_number

    allowed_phone = os.getenv(
        "DASHBOARD_ALLOWED_PHONE", ""
    )

    if (
        not allowed_phone
        or phone_number != allowed_phone
    ):
        raise HTTPException(
            422,
            "Destination is not approved for dialing",
        )

    terminal = [
        state.value
        for state in TERMINAL_STATES
    ]

    active_call = await db.scalar(
        select(Call.id)
        .where(
            Call.claim_id == body.claim_id,
            Call.status.not_in(terminal),
        )
        .limit(1)
    )

    if active_call is not None:
        raise HTTPException(
            409,
            {
                "call_id": str(active_call),
                "message": (
                    "An existing non-terminal "
                    "call must be reconciled first"
                ),
            },
        )

    redis = request.app.state.redis

    lock_key = (
        f"dashboard:dial:cooldown:{body.claim_id}"
    )

    try:
        acquired = await redis.set(
            lock_key,
            "1",
            nx=True,
            ex=180,
        )
    except Exception:
        raise HTTPException(
            503,
            "Dial protection unavailable",
        )

    if not acquired:
        raise HTTPException(
            429,
            "Dial cooldown active. Wait before retrying.",
        )

    # Do not hold the read transaction open
    # during the external provider request.
    await db.rollback()

    return await execute_dial(
        DialCallRequest(
            claim_id=body.claim_id,
            phone_number=phone_number,
        ),
        request,
    )

from sqlalchemy import func, case, and_, Float


@router.get("/analytics")
async def dashboard_analytics(
    db: AsyncSession = Depends(get_db),
):
    terminal = [
        "completed",
        "failed",
        "busy",
        "disconnected",
    ]

    successful = and_(
        Call.status == "completed",
        Call.outcome == "claim_followup_completed",
        ClaimFollowup.id.is_not(None),
    )

    voicemail = and_(
        Call.status == "completed",
        Call.outcome == "skip_voicemail",
    )

    summary_query = (
        select(
            func.count(Call.id).label("total"),
            func.count(
                case(
                    (Call.status.not_in(terminal), 1)
                )
            ).label("active"),
            func.count(
                case(
                    (Call.status.in_(terminal), 1)
                )
            ).label("terminal"),
            func.count(
                case(
                    (Call.status == "completed", 1)
                )
            ).label("completed"),
            func.count(
                case((successful, 1))
            ).label("successful"),
            func.count(
                case((voicemail, 1))
            ).label("voicemail"),
        )
        .select_from(Call)
        .outerjoin(
            ClaimFollowup,
            ClaimFollowup.call_id == Call.id,
        )
    )

    summary = (
        await db.execute(summary_query)
    ).one()

    total = int(summary.total)
    active = int(summary.active)
    terminal_count = int(summary.terminal)
    completed = int(summary.completed)
    successful_count = int(summary.successful)
    voicemail_count = int(summary.voicemail)

    processor = CallEvent.payload[
        "processor"
    ].as_string()

    kind = CallEvent.payload[
        "kind"
    ].as_string()

    seconds = CallEvent.payload[
        "seconds"
    ].as_float()

    service = case(
        (
            processor.startswith(
                "DeepgramSTTService",
                autoescape=True,
            ),
            "STT",
        ),
        (
            processor.startswith(
                "GoogleLLMService",
                autoescape=True,
            ),
            "LLM",
        ),
        (
            processor.startswith(
                "DeepgramTTSService",
                autoescape=True,
            ),
            "TTS",
        ),
        else_="unknown",
    )

    latency_query = (
        select(
            service.label("service"),
            func.count().label("samples"),
            func.avg(seconds).label("average"),
            func.min(seconds).label("minimum"),
            func.max(seconds).label("maximum"),
        )
        .where(
            CallEvent.event_type == "metric.observed",
            kind == "TTFBMetricsData",
            seconds > 0,
            seconds < float("inf"),
            service != "unknown",
        )
        .group_by(service)
    )

    latency_rows = (
        await db.execute(latency_query)
    ).all()

    latency_by_service = {
        row.service: {
            "service": row.service,
            "samples": int(row.samples),
            "average_ms": round(row.average * 1000),
            "minimum_ms": round(row.minimum * 1000),
            "maximum_ms": round(row.maximum * 1000),
        }
        for row in latency_rows
    }

    latency = [
        latency_by_service.get(
            name,
            {
                "service": name,
                "samples": 0,
                "average_ms": None,
                "minimum_ms": None,
                "maximum_ms": None,
            },
        )
        for name in ("STT", "LLM", "TTS")
    ]

    recent_rows = (
        await db.execute(
            call_query()
            .order_by(
                Call.created_at.desc(),
                Call.id.desc(),
            )
            .limit(5)
        )
    ).all()

    return {
        "scope": "all_persisted_calls",
        "total_calls": total,
        "active_calls": active,
        "terminal_calls": terminal_count,
        "completed_calls": completed,
        "successful_followups": successful_count,
        "voicemail_skips": voicemail_count,
        "other_terminal_calls": (
            terminal_count
            - successful_count
            - voicemail_count
        ),
        "followup_success_rate": (
            round(
                successful_count
                / terminal_count
                * 100,
                1,
            )
            if terminal_count
            else None
        ),
        "latency": latency,
        "recent_calls": [
            serialize_call(row)
            for row in recent_rows
        ],
    }