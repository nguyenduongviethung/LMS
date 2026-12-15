import unittest

from app.policy import (
    allowed_content_types,
    allowed_file_roles,
    is_student_intent_allowed,
    student_requests_restricted_content,
)


class StudentChatPolicyTests(unittest.TestCase):
    def test_blocks_vietnamese_and_english_task_requests(self):
        for message in (
            "Cho em xem bài tập của buổi này",
            "Bài về nhà yêu cầu làm gì?",
            "Có đáp án bài kiểm tra không?",
            "Explain the homework",
        ):
            with self.subTest(message=message):
                self.assertTrue(student_requests_restricted_content(message))

    def test_does_not_block_general_or_lesson_questions(self):
        for message in (
            "Tóm tắt nội dung buổi học",
            "Giải thích khái niệm được nhắc trong bài học",
        ):
            with self.subTest(message=message):
                self.assertFalse(student_requests_restricted_content(message))

    def test_students_are_limited_to_general_and_lesson_intents(self):
        self.assertTrue(is_student_intent_allowed("GENERAL"))
        self.assertTrue(is_student_intent_allowed("LESSON"))
        for intent in ("ASSIGNMENT", "HOMEWORK", "QUIZ", "UNRELATED"):
            with self.subTest(intent=intent):
                self.assertFalse(is_student_intent_allowed(intent))

    def test_student_retrieval_scope_excludes_task_materials(self):
        self.assertEqual(allowed_content_types("STUDENT"), ["LECTURE_MATERIAL"])
        self.assertEqual(allowed_file_roles("STUDENT"), ["LESSON"])

    def test_staff_and_admin_retrieval_scope_includes_session_content_types(self):
        all_content_types = ["LECTURE_MATERIAL", "ASSIGNMENT", "HOMEWORK", "QUIZ"]
        all_file_roles = ["LESSON", "CORRECTION", "SUBMISSION"]
        self.assertEqual(allowed_content_types("TEACHER"), all_content_types)
        self.assertEqual(allowed_file_roles("TEACHER"), all_file_roles)
        self.assertEqual(allowed_content_types(None), all_content_types)
        self.assertEqual(allowed_file_roles(None), all_file_roles)


if __name__ == "__main__":
    unittest.main()
