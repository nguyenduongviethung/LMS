import unittest

from app.main import MAX_CONTEXT_CHUNKS, Source, _select_summary_chunks


class SummaryChunkSelectionTests(unittest.TestCase):
    def test_summary_keeps_all_chunks_when_they_fit_the_context(self):
        source = Source("document-a", "Lesson.pdf", "Lesson", "LECTURE_MATERIAL")
        ranked = [
            (0.9, "first part", source),
            (0.8, "second part", source),
            (0.7, "third part", source),
        ]

        selected = _select_summary_chunks(ranked)

        self.assertEqual([item[1] for item in selected], ["first part", "second part", "third part"])

    def test_summary_covers_each_document_before_using_extra_context(self):
        first_source = Source("document-a", "Lesson.pdf", "Lesson", "LECTURE_MATERIAL")
        second_source = Source("document-b", "Quiz.pdf", "Quiz", "QUIZ")
        ranked = [
            (0.99, "lesson part 1", first_source),
            (0.98, "lesson part 2", first_source),
            (0.90, "quiz part 1", second_source),
            (0.80, "lesson part 3", first_source),
        ]

        selected = _select_summary_chunks(ranked)

        self.assertEqual(
            [item[1] for item in selected],
            ["lesson part 1", "quiz part 1", "lesson part 2", "lesson part 3"],
        )

    def test_summary_obeys_context_limit_without_excluding_documents(self):
        sources = [
            Source(f"document-{index}", f"file-{index}.pdf", f"content-{index}", "ASSIGNMENT")
            for index in range(MAX_CONTEXT_CHUNKS + 2)
        ]
        ranked = [(1.0 - index / 100, f"part-{index}", source) for index, source in enumerate(sources)]

        selected = _select_summary_chunks(ranked)

        self.assertEqual(len(selected), MAX_CONTEXT_CHUNKS)
        self.assertEqual(
            {item[2].key for item in selected},
            {source.key for source in sources[:MAX_CONTEXT_CHUNKS]},
        )


if __name__ == "__main__":
    unittest.main()
