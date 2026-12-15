import hashlib
import hmac
import os
import time
import unittest
from uuid import UUID
from unittest.mock import patch

from fastapi import HTTPException
from starlette.requests import Request

from app.security import verify_internal_request

USER_ID = "c1850307-cd4c-4c80-a880-6f9c6951924f"
SECRET = "test-internal-secret-with-at-least-32-characters"
BODY = b'{"message":"Summarize this session"}'


def signed_request(body=BODY, timestamp=None):
    timestamp = str(timestamp or int(time.time() * 1000))
    path = "/sessions/1912dbdd-52c0-4fa2-a1a6-632152a3a141/chat"
    canonical = b"\n".join(
        (
            timestamp.encode(),
            b"POST",
            path.encode(),
            USER_ID.encode(),
            b"USER",
            body,
        )
    )
    signature = hmac.new(SECRET.encode(), canonical, hashlib.sha256).hexdigest()
    scope = {
        "type": "http",
        "method": "POST",
        "path": path,
        "headers": [
            (b"x-lms-user-id", USER_ID.encode()),
            (b"x-lms-account-role", b"USER"),
            (b"x-lms-timestamp", timestamp.encode()),
            (b"x-lms-signature", signature.encode()),
        ],
    }
    return Request(scope)


class InternalRequestSecurityTests(unittest.TestCase):
    def test_accepts_a_valid_signed_identity(self):
        with patch.dict(os.environ, {"CHATBOT_INTERNAL_SECRET": SECRET}):
            user_id, account_role = verify_internal_request(signed_request(), BODY)

        self.assertEqual(user_id, UUID(USER_ID))
        self.assertEqual(account_role, "USER")

    def test_rejects_a_body_that_does_not_match_the_signature(self):
        with patch.dict(os.environ, {"CHATBOT_INTERNAL_SECRET": SECRET}):
            with self.assertRaises(HTTPException) as raised:
                verify_internal_request(signed_request(), b'{"message":"tampered"}')

        self.assertEqual(raised.exception.status_code, 401)

    def test_rejects_an_expired_signature(self):
        expired_timestamp = str(int((time.time() - 120) * 1000))
        with patch.dict(os.environ, {"CHATBOT_INTERNAL_SECRET": SECRET}):
            with self.assertRaises(HTTPException) as raised:
                verify_internal_request(signed_request(timestamp=expired_timestamp), BODY)

        self.assertEqual(raised.exception.status_code, 401)


if __name__ == "__main__":
    unittest.main()
