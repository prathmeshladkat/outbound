import asyncio
import json
import secrets
from uuid import UUID

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.core.config import settings

router = APIRouter()


def notification(raw):
    try:
        data = json.loads(raw)
        call_id = str(UUID(data['call_id']))
        event_type = data['event_type']
        if not isinstance(event_type, str) or len(event_type) > 100:
            return None
        result = {'type': 'call_event', 'call_id': call_id, 'event_type': event_type}
        if data.get('event_id'):
            result['event_id'] = str(UUID(data['event_id']))
        return result
    except (ValueError, TypeError, KeyError, AttributeError):
        return None


@router.websocket('/dashboard/ws')
async def dashboard_socket(ws: WebSocket):
    if ws.headers.get('origin') not in {'http://localhost:5173', 'http://127.0.0.1:5173'}:
        await ws.close(code=1008)
        return
    await ws.accept()
    try:
        auth = await asyncio.wait_for(ws.receive_json(), 5)
        token = auth.get('token') if isinstance(auth, dict) else None
        if not settings.dashboard_access_token or not isinstance(token, str) or not secrets.compare_digest(token.encode(), settings.dashboard_access_token.encode()):
            await ws.close(code=1008)
            return
        async with ws.app.state.redis.pubsub() as sub:
            await asyncio.wait_for(sub.subscribe('calls.events'), 5)
            await ws.send_json({'type': 'ready'})

            async def receive():
                while True:
                    await ws.receive_text()

            async def forward():
                while True:
                    message = await sub.get_message(ignore_subscribe_messages=False, timeout=1)
                    if message and message['type'] == 'message':
                        event = notification(message['data'])
                        if event:
                            await asyncio.wait_for(ws.send_json(event), 5)
                    elif message and message['type'] == 'subscribe':
                        await ws.send_json({'type': 'resync'})

            async def heartbeat():
                while True:
                    await asyncio.sleep(10)
                    await asyncio.wait_for(ws.send_json({'type': 'heartbeat'}), 5)

            tasks = [asyncio.create_task(receive()), asyncio.create_task(forward()), asyncio.create_task(heartbeat())]
            try:
                done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
                for task in done:
                    task.result()
            finally:
                for task in tasks:
                    task.cancel()
                await asyncio.gather(*tasks, return_exceptions=True)
    except WebSocketDisconnect:
        pass
    except Exception:
        try:
            await ws.close(code=1011)
        except (RuntimeError, WebSocketDisconnect):
            pass
