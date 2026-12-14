import {
  AttendanceStatus,
  ContentType,
  TaskResultStatus,
  UserClassRole,
  UserClassStatus,
} from '@prisma/client';
import { prisma } from '../../src/database/client';

export async function seedLearningData() {
  const demoClassNames = Array.from({ length: 5 }, (_, index) => `Class ${index + 1}`);
  const studentMemberships = await prisma.userClass.findMany({
    where: {
      role: UserClassRole.STUDENT,
      status: UserClassStatus.ACTIVE,
      deletedAt: null,
      user: { status: 'ACTIVE', deletedAt: null },
      class: { name: { in: demoClassNames }, deletedAt: null },
    },
    select: {
      userClassId: true,
      userId: true,
      classId: true,
      class: {
        select: {
          name: true,
          sessions: {
            where: { deletedAt: null },
            orderBy: { name: 'asc' },
            select: {
              sessionId: true,
              name: true,
              sessionContents: {
                orderBy: { content: { name: 'asc' } },
                select: {
                  contentId: true,
                  content: { select: { name: true, type: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  for (const [studentIndex, membership] of studentMemberships.entries()) {
    let taskOrdinal = 0;
    const reviewer = await prisma.userClass.findFirst({
      where: {
        classId: membership.classId,
        role: { in: [UserClassRole.TEACHER, UserClassRole.TEACHER_ASSISTANT] },
        status: UserClassStatus.ACTIVE,
        deletedAt: null,
        user: { deletedAt: null },
      },
      select: { userId: true },
      orderBy: { role: 'asc' },
    });

    for (const [sessionIndex, session] of membership.class.sessions.entries()) {
      const attendanceOptions = [
        AttendanceStatus.PRESENT,
        AttendanceStatus.ABSENT,
        AttendanceStatus.NOT_TAKEN,
        AttendanceStatus.PRESENT,
      ];
      await prisma.attendance.upsert({
        where: {
          userClassId_sessionId: {
            userClassId: membership.userClassId,
            sessionId: session.sessionId,
          },
        },
        create: {
          userClassId: membership.userClassId,
          sessionId: session.sessionId,
          status: attendanceOptions[(studentIndex + sessionIndex) % attendanceOptions.length]!,
          note: sessionIndex === 1 ? 'Demo attendance note' : '',
        },
        update: {
          status: attendanceOptions[(studentIndex + sessionIndex) % attendanceOptions.length]!,
          note: sessionIndex === 1 ? 'Demo attendance note' : '',
        },
      });

      for (const sessionContent of session.sessionContents) {
        if (sessionContent.content.type === ContentType.LECTURE_MATERIAL) continue;

        const isCompleted = taskOrdinal % 10 < 7;
        const status = isCompleted
          ? TaskResultStatus.COMPLETED
          : taskOrdinal % 10 === 7
            ? TaskResultStatus.PENDING
            : TaskResultStatus.OVERDUE;
        const score = isCompleted ? 7 + (taskOrdinal % 4) : null;
        const reviews = isCompleted ? 'Good work. Keep it up!' : '';
        taskOrdinal++;
        await prisma.taskResult.upsert({
          where: {
            userClassId_sessionId_contentId: {
              userClassId: membership.userClassId,
              sessionId: session.sessionId,
              contentId: sessionContent.contentId,
            },
          },
          create: {
            userClassId: membership.userClassId,
            sessionId: session.sessionId,
            contentId: sessionContent.contentId,
            status,
            score,
            reviews,
          },
          update: { status, score, reviews },
        });
      }
    }

    if (reviewer) {
      const reviewContent = `Demo review for ${membership.class.name}`;
      const existingReview = await prisma.review.findFirst({
        where: {
          studentId: membership.userId,
          reviewerId: reviewer.userId,
          classId: membership.classId,
          content: reviewContent,
          deletedAt: null,
        },
        select: { reviewId: true },
      });
      if (!existingReview) {
        await prisma.review.create({
          data: {
            studentId: membership.userId,
            reviewerId: reviewer.userId,
            classId: membership.classId,
            content: reviewContent,
          },
        });
      }
    }
  }

  const assistants = await prisma.userClass.findMany({
    where: {
      role: UserClassRole.TEACHER_ASSISTANT,
      status: UserClassStatus.ACTIVE,
      deletedAt: null,
      class: { name: { in: demoClassNames }, deletedAt: null },
    },
    select: {
      userClassId: true,
      class: { select: { sessions: { where: { deletedAt: null }, select: { sessionId: true } } } },
    },
  });
  for (const [assistantIndex, assistant] of assistants.entries()) {
    for (const [sessionIndex, session] of assistant.class.sessions.entries()) {
      await prisma.sessionSupport.upsert({
        where: {
          userClassId_sessionId: {
            userClassId: assistant.userClassId,
            sessionId: session.sessionId,
          },
        },
        create: {
          userClassId: assistant.userClassId,
          sessionId: session.sessionId,
          status: (assistantIndex + sessionIndex) % 2 === 0
            ? AttendanceStatus.PRESENT
            : AttendanceStatus.NOT_TAKEN,
        },
        update: {
          status: (assistantIndex + sessionIndex) % 2 === 0
            ? AttendanceStatus.PRESENT
            : AttendanceStatus.NOT_TAKEN,
        },
      });
    }
  }

  console.log('Demo attendance, task results, reviews, and support records completed');
}
