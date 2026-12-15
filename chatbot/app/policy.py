import re
from typing import Literal

Intent = Literal["GENERAL", "LESSON", "ASSIGNMENT", "HOMEWORK", "QUIZ", "UNRELATED"]

STUDENT_ALLOWED_INTENTS = {"GENERAL", "LESSON"}
ALL_CONTENT_TYPES = ["LECTURE_MATERIAL", "ASSIGNMENT", "HOMEWORK", "QUIZ"]
ALL_FILE_ROLES = ["LESSON", "CORRECTION", "SUBMISSION"]

_STUDENT_RESTRICTED_TERMS = re.compile(
    r"\b(?:bài\s*tập|bài\s*về\s*nhà|bài\s*kiểm\s*tra|kiểm\s*tra|"
    r"đề\s*bài|đáp\s*án|bài\s*chữa|bài\s*nộp|assignment|homework|quiz|test)\b",
    re.IGNORECASE,
)


def student_requests_restricted_content(message: str) -> bool:
    return _STUDENT_RESTRICTED_TERMS.search(message) is not None


def is_student_intent_allowed(intent: Intent) -> bool:
    return intent in STUDENT_ALLOWED_INTENTS


def allowed_content_types(class_role: str | None) -> list[str]:
    return ["LECTURE_MATERIAL"] if class_role == "STUDENT" else ALL_CONTENT_TYPES.copy()


def allowed_file_roles(class_role: str | None) -> list[str]:
    return ["LESSON"] if class_role == "STUDENT" else ALL_FILE_ROLES.copy()
