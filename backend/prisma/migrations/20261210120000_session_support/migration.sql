CREATE TABLE "SessionSupport" (
    "userClassId" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "status" "AttendanceStatus" NOT NULL DEFAULT 'NOT_TAKEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SessionSupport_pkey" PRIMARY KEY ("userClassId", "sessionId")
);

CREATE INDEX "SessionSupport_sessionId_status_idx"
ON "SessionSupport"("sessionId", "status");

ALTER TABLE "SessionSupport"
ADD CONSTRAINT "SessionSupport_userClassId_fkey"
FOREIGN KEY ("userClassId") REFERENCES "UserClass"("userClassId")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SessionSupport"
ADD CONSTRAINT "SessionSupport_sessionId_fkey"
FOREIGN KEY ("sessionId") REFERENCES "Session"("sessionId")
ON DELETE RESTRICT ON UPDATE CASCADE;
