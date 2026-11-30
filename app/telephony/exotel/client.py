import os
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode
from uuid import UUID
import httpx
import xml.etree.ElementTree as ET
from loguru import logger


def correlated_url(url: str, call_id: UUID) -> str:
    parts = urlsplit(url)
    if parts.scheme != "wss" or not parts.hostname or "/ws/exotel-outbound/" not in parts.path or parts.fragment:
        raise ValueError("Expected outbound wss stream URL")
    query = [(k,v) for k,v in parse_qsl(parts.query) if k != "call_id"]
    path = parts.path.rstrip("/")
    prefix, token = path.rsplit("/", 1)
    if not prefix.endswith("/ws/exotel-outbound") or not token:
        raise ValueError("Expected base outbound stream URL")
    return urlunsplit(parts._replace(path=f"{path}/{call_id}", query=urlencode(query)))


class ExotelClient:
    def __init__(self):
        keys = ("EXOTEL_API_KEY", "EXOTEL_API_TOKEN", "EXOTEL_ACCOUNT_SID", "EXOTEL_API_HOST", "EXOTEL_CALLER_ID", "EXOTEL_STREAM_URL")
        self.config = {key: os.getenv(key, "") for key in keys}
        if not all(self.config.values()):
            raise ValueError("Missing Exotel configuration")

    async def dial(self, phone: str, call_id: UUID) -> str:
        c = self.config
        url = f'https://{c["EXOTEL_API_HOST"]}/v1/Accounts/{c["EXOTEL_ACCOUNT_SID"]}/Calls/connect'
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(url, auth=(c["EXOTEL_API_KEY"], c["EXOTEL_API_TOKEN"]), data={
                "From": phone, "CallerId": c["EXOTEL_CALLER_ID"],
                "StreamUrl": correlated_url(c["EXOTEL_STREAM_URL"], call_id),
                "StreamType": "bidirectional", "Record": "false", "TimeLimit": "120"})
            response.raise_for_status()
            return parse_provider_sid(response)


def parse_provider_sid(response):
    try:
        sid = response.json()["Call"]["Sid"]
    except ValueError:
        logger.info("[DIAL] Non-JSON response status={} content_type={}",
                    response.status_code, response.headers.get("content-type", "unknown"))
        try:
            root = ET.fromstring(response.content)
        except ET.ParseError:
            raise ValueError("Unsupported Exotel response format") from None
        calls = [node for node in root.iter() if node.tag.split("}")[-1] == "Call"]
        if len(calls) != 1:
            raise ValueError("Expected one Exotel Call element")
        sids = [node.text for node in calls[0] if node.tag.split("}")[-1] == "Sid"]
        sid = sids[0] if len(sids) == 1 else None
    if not isinstance(sid, str) or not sid.strip() or len(sid.strip()) > 128:
        raise ValueError("Invalid provider SID")
    return sid.strip()

