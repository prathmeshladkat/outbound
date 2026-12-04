import logging
import re
from fastapi import FastAPI

from app.core.lifecycle import lifespan
from app.api.routes.health import router as health_router
from app.api.routes.calls import router as calls_router
from app.api.websocket.audio import router as audio_router
from app.api.websocket.exotel import router as exotel_router

class WebSocketTokenFilter(logging.Filter):
    pattern = re.compile(
        r"(/ws/exotel-outbound/)[^/\s?\"']+"
    )

    def filter(self, record: logging.LogRecord) -> bool:
        message = record.getMessage()

        redacted = self.pattern.sub(
            r"\1[REDACTED]",
            message,
        )

        if redacted != message:
            record.msg = redacted
            record.args = ()

        return True


logging.getLogger("uvicorn.error").addFilter(
    WebSocketTokenFilter()
)

logging.getLogger("uvicorn.access").addFilter(
    WebSocketTokenFilter()
)

app = FastAPI(
    title="Payer Voice Agent",
    version="0.1.0",
    lifespan=lifespan,
)

app.include_router(health_router)
app.include_router(audio_router)
app.include_router(calls_router)
app.include_router(exotel_router)
from app.api.routes.dashboard import router as dashboard_router
app.include_router(dashboard_router)

from app.api.websocket.dashboard import router as dashboard_ws_router
app.include_router(dashboard_ws_router)
