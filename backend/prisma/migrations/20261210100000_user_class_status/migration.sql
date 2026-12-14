-- Stop rather than discard memberships or attendance/task-result references.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "UserClass"
        GROUP BY "userId", "classId"
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Cannot enforce one UserClass per user and class: duplicate memberships exist. Resolve them and rerun this migration.';
    END IF;
END $$;

CREATE TYPE "UserClassStatus" AS ENUM ('ACTIVE', 'SUSPENDED');

ALTER TABLE "UserClass"
ADD COLUMN "status" "UserClassStatus" NOT NULL DEFAULT 'ACTIVE';

UPDATE "UserClass"
SET "status" = 'SUSPENDED'
WHERE "withdrawnAt" IS NOT NULL;

DROP INDEX "UserClass_classId_role_enrolledAt_withdrawnAt_idx";
DROP INDEX "UserClass_userId_role_idx";
DROP INDEX "UserClass_userId_classId_role_key";

ALTER TABLE "UserClass"
DROP COLUMN "withdrawnAt";

CREATE INDEX "UserClass_classId_status_role_enrolledAt_idx"
ON "UserClass"("classId", "status", "role", "enrolledAt");

CREATE INDEX "UserClass_userId_status_idx"
ON "UserClass"("userId", "status");

CREATE INDEX "UserClass_userId_role_status_idx"
ON "UserClass"("userId", "role", "status");

CREATE UNIQUE INDEX "UserClass_userId_classId_key"
ON "UserClass"("userId", "classId");

CREATE INDEX "User_status_deletedAt_idx"
ON "User"("status", "deletedAt");

CREATE INDEX "User_role_status_deletedAt_idx"
ON "User"("role", "status", "deletedAt");

CREATE INDEX "Class_status_deletedAt_idx"
ON "Class"("status", "deletedAt");
