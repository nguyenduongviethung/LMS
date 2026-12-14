-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'USER');

-- CreateEnum
CREATE TYPE "UserClassRole" AS ENUM ('STUDENT', 'TEACHER', 'TEACHER_ASSISTANT');

-- CreateEnum
CREATE TYPE "ClassStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "TuitionStatus" AS ENUM ('PAID', 'UNPAID', 'PENDING');

-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'ABSENT', 'NOT_TAKEN');

-- CreateEnum
CREATE TYPE "TaskResultStatus" AS ENUM ('COMPLETED', 'PENDING', 'OVERDUE', 'NOT_TAKEN');

-- CreateEnum
CREATE TYPE "ProgramStatus" AS ENUM ('DRAFT', 'ACTIVE', 'DEPRECATED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "UserProgramRole" AS ENUM ('OWNER', 'EDITOR', 'VIEWER');

-- CreateEnum
CREATE TYPE "ContentType" AS ENUM ('LECTURE_MATERIAL', 'ASSIGNMENT', 'HOMEWORK', 'QUIZ');

-- CreateEnum
CREATE TYPE "FileType" AS ENUM ('FILE', 'LINK');

-- CreateEnum
CREATE TYPE "ContentFileRole" AS ENUM ('LESSON_FILE', 'CORRECTION_FILE', 'SUBMISSION_LINK');

-- CreateTable
CREATE TABLE "User" (
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "avatarKey" TEXT,
    "avatarContentType" TEXT,
    "birthDate" TIMESTAMP(3),
    "studyPlace" TEXT NOT NULL,
    "workPlace" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "refreshToken" TEXT,
    "otp" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "User_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Class" (
    "classId" UUID NOT NULL,
    "status" "ClassStatus" NOT NULL DEFAULT 'OPEN',
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "defaultTuition" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Class_pkey" PRIMARY KEY ("classId")
);

-- CreateTable
CREATE TABLE "UserClass" (
    "userClassId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "classId" UUID NOT NULL,
    "role" "UserClassRole" NOT NULL,
    "enrolledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawnAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "UserClass_pkey" PRIMARY KEY ("userClassId")
);

-- CreateTable
CREATE TABLE "Review" (
    "reviewId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "reviewerId" UUID NOT NULL,
    "classId" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Review_pkey" PRIMARY KEY ("reviewId")
);

-- CreateTable
CREATE TABLE "Tuition" (
    "userId" UUID NOT NULL,
    "classId" UUID NOT NULL,
    "status" "TuitionStatus" NOT NULL DEFAULT 'UNPAID',
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Tuition_pkey" PRIMARY KEY ("userId","classId","month","year")
);

-- CreateTable
CREATE TABLE "Schedule" (
    "scheduleId" UUID NOT NULL,
    "classId" UUID NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startTime" TEXT NOT NULL,
    "duration" INTEGER NOT NULL,

    CONSTRAINT "Schedule_pkey" PRIMARY KEY ("scheduleId")
);

-- CreateTable
CREATE TABLE "Session" (
    "sessionId" UUID NOT NULL,
    "templateSessionId" UUID,
    "classId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "startTime" TIMESTAMP(3),
    "duration" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("sessionId")
);

-- CreateTable
CREATE TABLE "Attendance" (
    "userClassId" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "status" "AttendanceStatus" NOT NULL DEFAULT 'ABSENT',
    "note" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Attendance_pkey" PRIMARY KEY ("userClassId","sessionId")
);

-- CreateTable
CREATE TABLE "TaskResult" (
    "userClassId" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "contentId" UUID NOT NULL,
    "status" "TaskResultStatus" NOT NULL DEFAULT 'PENDING',
    "score" DOUBLE PRECISION,
    "reviews" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "TaskResult_pkey" PRIMARY KEY ("userClassId","sessionId","contentId")
);

-- CreateTable
CREATE TABLE "Program" (
    "programId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "ProgramStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Program_pkey" PRIMARY KEY ("programId")
);

-- CreateTable
CREATE TABLE "UserProgram" (
    "userProgramId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "role" "UserProgramRole" NOT NULL DEFAULT 'VIEWER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "UserProgram_pkey" PRIMARY KEY ("userProgramId")
);

-- CreateTable
CREATE TABLE "TemplateSession" (
    "templateSessionId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "programId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "TemplateSession_pkey" PRIMARY KEY ("templateSessionId")
);

-- CreateTable
CREATE TABLE "SessionContent" (
    "sessionId" UUID NOT NULL,
    "contentId" UUID NOT NULL,

    CONSTRAINT "SessionContent_pkey" PRIMARY KEY ("sessionId","contentId")
);

-- CreateTable
CREATE TABLE "TemplateSessionContent" (
    "templateSessionId" UUID NOT NULL,
    "contentId" UUID NOT NULL,

    CONSTRAINT "TemplateSessionContent_pkey" PRIMARY KEY ("templateSessionId","contentId")
);

-- CreateTable
CREATE TABLE "Content" (
    "contentId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "deadline" TIMESTAMP(3),
    "cutoffScore" DOUBLE PRECISION,
    "type" "ContentType" NOT NULL DEFAULT 'LECTURE_MATERIAL',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Content_pkey" PRIMARY KEY ("contentId")
);

-- CreateTable
CREATE TABLE "File" (
    "fileId" UUID NOT NULL,
    "filename" TEXT NOT NULL,
    "filetype" "FileType" NOT NULL,
    "filepath" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "filesize" INTEGER,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "File_pkey" PRIMARY KEY ("fileId")
);

-- CreateTable
CREATE TABLE "ContentFile" (
    "contentId" UUID NOT NULL,
    "fileId" UUID NOT NULL,
    "role" "ContentFileRole" NOT NULL DEFAULT 'LESSON_FILE',

    CONSTRAINT "ContentFile_pkey" PRIMARY KEY ("contentId","fileId")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "UserClass_classId_role_enrolledAt_withdrawnAt_idx" ON "UserClass"("classId", "role", "enrolledAt", "withdrawnAt");

-- CreateIndex
CREATE INDEX "UserClass_userId_role_idx" ON "UserClass"("userId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "UserClass_userId_classId_role_key" ON "UserClass"("userId", "classId", "role");

-- CreateIndex
CREATE INDEX "Review_studentId_classId_createdAt_idx" ON "Review"("studentId", "classId", "createdAt");

-- CreateIndex
CREATE INDEX "Review_reviewerId_classId_idx" ON "Review"("reviewerId", "classId");

-- CreateIndex
CREATE INDEX "Schedule_classId_idx" ON "Schedule"("classId");

-- CreateIndex
CREATE INDEX "Session_classId_idx" ON "Session"("classId");

-- CreateIndex
CREATE INDEX "Session_templateSessionId_idx" ON "Session"("templateSessionId");

-- CreateIndex
CREATE INDEX "Attendance_sessionId_idx" ON "Attendance"("sessionId");

-- CreateIndex
CREATE INDEX "TaskResult_sessionId_contentId_idx" ON "TaskResult"("sessionId", "contentId");

-- CreateIndex
CREATE INDEX "UserProgram_programId_idx" ON "UserProgram"("programId");

-- CreateIndex
CREATE UNIQUE INDEX "UserProgram_userId_programId_key" ON "UserProgram"("userId", "programId");

-- CreateIndex
CREATE INDEX "TemplateSession_programId_idx" ON "TemplateSession"("programId");

-- CreateIndex
CREATE INDEX "SessionContent_contentId_idx" ON "SessionContent"("contentId");

-- CreateIndex
CREATE INDEX "TemplateSessionContent_contentId_idx" ON "TemplateSessionContent"("contentId");

-- CreateIndex
CREATE INDEX "ContentFile_fileId_idx" ON "ContentFile"("fileId");

-- AddForeignKey
ALTER TABLE "UserClass" ADD CONSTRAINT "UserClass_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserClass" ADD CONSTRAINT "UserClass_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("classId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("classId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tuition" ADD CONSTRAINT "Tuition_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tuition" ADD CONSTRAINT "Tuition_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("classId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Schedule" ADD CONSTRAINT "Schedule_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("classId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_templateSessionId_fkey" FOREIGN KEY ("templateSessionId") REFERENCES "TemplateSession"("templateSessionId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("classId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_userClassId_fkey" FOREIGN KEY ("userClassId") REFERENCES "UserClass"("userClassId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("sessionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskResult" ADD CONSTRAINT "TaskResult_userClassId_fkey" FOREIGN KEY ("userClassId") REFERENCES "UserClass"("userClassId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskResult" ADD CONSTRAINT "TaskResult_sessionId_contentId_fkey" FOREIGN KEY ("sessionId", "contentId") REFERENCES "SessionContent"("sessionId", "contentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserProgram" ADD CONSTRAINT "UserProgram_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserProgram" ADD CONSTRAINT "UserProgram_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("programId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateSession" ADD CONSTRAINT "TemplateSession_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("programId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionContent" ADD CONSTRAINT "SessionContent_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("sessionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionContent" ADD CONSTRAINT "SessionContent_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "Content"("contentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateSessionContent" ADD CONSTRAINT "TemplateSessionContent_templateSessionId_fkey" FOREIGN KEY ("templateSessionId") REFERENCES "TemplateSession"("templateSessionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateSessionContent" ADD CONSTRAINT "TemplateSessionContent_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "Content"("contentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContentFile" ADD CONSTRAINT "ContentFile_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "Content"("contentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContentFile" ADD CONSTRAINT "ContentFile_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "File"("fileId") ON DELETE RESTRICT ON UPDATE CASCADE;
