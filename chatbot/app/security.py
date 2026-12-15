import hashlib
import hmac
import os
import time
from uuid import UUID

from fastapi import HTTPException, Request


def verify_internal_request(request: Request, body: bytes) -> tuple[UUID, str]:
    secret = os.getenv("CHATBOT_INTERNAL_SECRET", "")
    if len(secret) < 32:
        raise HTTPException(status_code=503, detail="Chatbot internal authentication is not configured")

    user_id = request.headers.get("X-LMS-User-Id", "")
    account_role = request.headers.get("X-LMS-Account-Role", "")
    timestamp = request.headers.get("X-LMS-Timestamp", "")
    supplied_signature = request.headers.get("X-LMS-Signature", "")

    try:
        parsed_user_id = UUID(user_id)
        timestamp_ms = int(timestamp)
    except (ValueError, TypeError):
        raise HTTPException(status_code=401, detail="Invalid internal identity")

    if account_role not in {"ADMIN", "USER"} or abs(time.time() * 1000 - timestamp_ms) > 60_000:
        raise HTTPException(status_code=401, detail="Expired or invalid internal identity")

    canonical_request = b"\n".join(
        (
            timestamp.encode(),
            request.method.encode(),
            request.url.path.encode(),
            user_id.encode(),
            account_role.encode(),
            body,
        )
    )
    expected_signature = hmac.new(
        secret.encode(),
        canonical_request,
        hashlib.sha256,
    ).hexdigest()

    if not hmac.compare_digest(supplied_signature, expected_signature):
        raise HTTPException(status_code=401, detail="Invalid internal request signature")

    return parsed_user_id, account_role
