ALTER TABLE "SessionContent"
ADD COLUMN "order" INTEGER NOT NULL DEFAULT 0;

WITH ordered_contents AS (
  SELECT
    "sessionId",
    "contentId",
    ROW_NUMBER() OVER (PARTITION BY "sessionId" ORDER BY "contentId") - 1 AS position
  FROM "SessionContent"
)
UPDATE "SessionContent" AS session_content
SET "order" = ordered_contents.position
FROM ordered_contents
WHERE session_content."sessionId" = ordered_contents."sessionId"
  AND session_content."contentId" = ordered_contents."contentId";

CREATE INDEX "SessionContent_sessionId_order_idx"
ON "SessionContent"("sessionId", "order");
