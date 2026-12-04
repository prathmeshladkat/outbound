
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request

from app.database.session import AsyncSessionLocal
from app.api.schemas.calls import (
    CreateCallRequest,
    DialCallRequest,
    TransitionRequest,
)
from app.orchestration.call_manager import (
    CallManager,
    CallNotFoundError,
)
from app.orchestration.state_machine import InvalidTransitionError


router = APIRouter(prefix="/calls", tags=["Calls"])


@router.post("")
async def create_call(
    body: CreateCallRequest,
    request: Request,
):
    async with AsyncSessionLocal() as db:

        manager = CallManager(
            db,
            request.app.state.redis,
        )

        call = await manager.create_call(body.phone_number)

        return {
            "call_id": str(call.id),
            "phone_number": call.phone_number,
            "status": call.status,
        }


@router.post("/{call_id}/transition")
async def transition_call(
    call_id: UUID,
    body: TransitionRequest,
    request: Request,
):
    async with AsyncSessionLocal() as db:

        manager = CallManager(
            db,
            request.app.state.redis,
        )

        try:
            return await manager.transition(
                call_id,
                body.target_state,
                body.metadata,
            )

        except InvalidTransitionError as exc:
            raise HTTPException(
                status_code=409,
                detail=str(exc),
            )

        except CallNotFoundError:
            raise HTTPException(
                status_code=404,
                detail="Call not found",
            )


@router.post("/dial", status_code=202)
async def dial_call(
    body: DialCallRequest,
    request: Request,
):
    import os
    import secrets

    token = os.getenv("EXOTEL_PROBE_TOKEN")

    supplied_token = request.headers.get(
        "X-Dial-Token", ""
    )

    if not token or not secrets.compare_digest(
        supplied_token.encode(),
        token.encode(),
    ):
        raise HTTPException(403, "Unauthorized")

    return await execute_dial(body, request)


async def execute_dial(
    body: DialCallRequest,
    request: Request,
):
    from app.telephony.exotel.client import (
        ExotelClient,
        correlated_url,
    )

    from app.services.call_identity import bind_identity
    from app.services.claims import ClaimUnavailableError
    from uuid import uuid4

    try:
        client = ExotelClient()

        correlated_url(
            client.config["EXOTEL_STREAM_URL"],
            uuid4(),
        )

    except ValueError:
        raise HTTPException(
            503,
            "Invalid Exotel configuration",
        )

    async with AsyncSessionLocal() as db:
        try:
            manager = CallManager(
                db,
                request.app.state.redis,
            )

            if body.claim_id is None:
                call = await manager.create_call(
                    body.phone_number
                )
            else:
                call = await manager.create_call(
                    body.phone_number,
                    claim_id=body.claim_id,
                )

        except ClaimUnavailableError:
            raise HTTPException(
                422,
                "Claim or destination unavailable",
            )

        call_id = call.id

    stage = "provider_dial"

    try:
        sid = await client.dial(
            body.phone_number,
            call_id,
        )

        stage = "identity_binding"

        await bind_identity(
            call_id,
            provider_sid=sid,
        )

    except Exception as exc:
        from loguru import logger
        import httpx

        status = (
            exc.response.status_code
            if isinstance(
                exc,
                httpx.HTTPStatusError,
            )
            else None
        )

        logger.error(
            "[DIAL] call_id={} stage={} "
            "exception_type={} http_status={}",
            call_id,
            stage,
            type(exc).__name__,
            status,
        )

        raise HTTPException(
            502,
            {
                "call_id": str(call_id),
                "message": (
                    "Dial result uncertain; "
                    "reconcile before retrying"
                ),
            },
        )

    return {
        "call_id": str(call_id),
        "provider_call_id": sid,
        "status": "initiated",
    }