import { Request, Response } from "express";
import { z } from "zod";
import { UserClassService } from "../service/userClass.service";
import { CreateUserClassRequest, createUserClassRequestSchema } from "@shared/src/dto/createUserClass/createUserClassRequest";
import { UpdateUserClassRequest, updateUserClassRequestSchema } from "@shared/src/dto/updateUserClass/updateUserClassRequest";
import { AttendanceService } from "../../attendance/service/attendance.service";
import { BadRequestError } from "@/common/errors/BadRequestError";
import { prisma } from "@/database/client";
import { AccessRole, UserClassRole, UserClassStatus } from "@shared/src/enums/userClass.enum";
import { AttendanceStatus } from "@shared/src/enums/attendance.enum";
import { ContentType } from "@shared/src/enums/content.enum";
import { TaskResultStatus } from "@shared/src/enums/taskResult.enum";
import { UserStatus } from "@shared/src/enums/user.enum";
import { NotFoundError } from "@/common/errors/NotFoundError";
import { isClosedClassForRole, getVisibleClassIdsForUser } from "@/common/utils/classAccess.util";
import { getEffectiveClassRole, hasClassRole, isAdministrator } from "@/common/utils/userAuthorization.util";
import ExcelJS from "exceljs";

function stripPrivateUserData<T extends {
  user: {
    userId: string;
    name: string;
    email?: string;
    phone?: string;
    birthDate?: Date | null;
    studyPlace?: string;
    workPlace?: string;
    role?: string;
    status?: string;
    createdAt?: Date;
    updatedAt?: Date;
    deletedAt?: Date | null;
  };
}>(
  record: T,
  currentUserId: string,
  isAdmin: boolean,
) {
  const { user, ...membership } = record;
  return {
    ...membership,
    user: {
      userId: user.userId,
      name: user.name,
      ...((isAdmin || user.userId === currentUserId) && user.email !== undefined ? { email: user.email } : {}),
      ...((isAdmin || user.userId === currentUserId) && user.phone !== undefined ? { phone: user.phone } : {}),
      ...(user.birthDate !== undefined ? { birthDate: user.birthDate } : {}),
      ...(user.studyPlace !== undefined ? { studyPlace: user.studyPlace } : {}),
      ...(user.workPlace !== undefined ? { workPlace: user.workPlace } : {}),
      ...(user.role !== undefined ? { role: user.role } : {}),
      ...(user.status !== undefined ? { status: user.status } : {}),
      ...(user.createdAt !== undefined ? { createdAt: user.createdAt } : {}),
      ...(user.updatedAt !== undefined ? { updatedAt: user.updatedAt } : {}),
      ...(user.deletedAt !== undefined ? { deletedAt: user.deletedAt } : {}),
    },
  };
}

const dashboardExportQuerySchema = z.object({
  monthStart: z.coerce.date().optional(),
  monthEnd: z.coerce.date().optional(),
  sessionId: z.string().optional(),
  attendanceStatus: z.enum(AttendanceStatus).optional(),
  contentType: z.enum(ContentType).optional(),
  taskStatus: z.enum(TaskResultStatus).optional(),
  reviewerId: z.string().optional(),
}).refine(
  query => (query.monthStart === undefined) === (query.monthEnd === undefined)
    && (!query.monthStart || !query.monthEnd || query.monthStart < query.monthEnd),
  { message: "Invalid month date range" },
);

async function findAccessibleUserClass(userClassId: string) {
  const membership = await prisma.userClass.findFirst({
    where: { userClassId, deletedAt: null, class: { deletedAt: null } },
    select: {
      userClassId: true,
      classId: true,
      userId: true,
      role: true,
      status: true,
      user: { select: { status: true } },
      class: { select: { status: true } },
    },
  });
  if (!membership) throw new NotFoundError("USER_CLASS.NOT_FOUND");
  return membership;
}

export const userClassController = {
  async getUserClass(req: Request<{ userClassId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const membership = await findAccessibleUserClass(req.params.userClassId);
    if (!isAdministrator(req.user)) {
      if (membership.status !== UserClassStatus.ACTIVE || membership.user.status !== "ACTIVE") {
        return res.status(403).json({ message: "Forbidden" });
      }
      const role = await getEffectiveClassRole(req.user, membership.classId);
      if (!role) return res.status(403).json({ message: "Forbidden" });
      if (await isClosedClassForRole(membership.classId, role)) {
        return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
      }
      const visibleClassIds = await getVisibleClassIdsForUser(req.user.userId);
      const isSelf = membership.userId === req.user.userId;
      if (!isSelf && !visibleClassIds.includes(membership.classId)) {
        return res.status(403).json({ message: "Forbidden" });
      }
    }
    const userClass = await UserClassService.getById(req.params.userClassId);
    return res.json(stripPrivateUserData(userClass, req.user.userId, isAdministrator(req.user)));
  },

  async getAttendance(req: Request<{ userClassId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const userClassId = req.params.userClassId;
    const membership = await findAccessibleUserClass(userClassId);
    if (membership.role !== UserClassRole.STUDENT) {
      return res.status(400).json({ message: "USER_CLASS.NOT_A_STUDENT" });
    }
    if (!isAdministrator(req.user)) {
      if (membership.status !== UserClassStatus.ACTIVE || membership.user.status !== "ACTIVE") {
        return res.status(403).json({ message: "Forbidden" });
      }
      const role = await getEffectiveClassRole(req.user, membership.classId);
      if (!role) return res.status(403).json({ message: "Forbidden" });
      if (await isClosedClassForRole(membership.classId, role)) {
        return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
      }
      const isSelfStudent = role === AccessRole.STUDENT && membership.userId === req.user.userId;
      const visibleClassIds = await getVisibleClassIdsForUser(req.user.userId);
      if (!isSelfStudent && !visibleClassIds.includes(membership.classId)) {
        return res.status(403).json({ message: "Forbidden" });
      }
    }
    const attendance = await AttendanceService.getUserClassAttendance(userClassId);
    return res.json(attendance.map(({ userClass, ...record }) => ({
      ...record,
      userClass: stripPrivateUserData(userClass, req.user!.userId, isAdministrator(req.user!)),
    })));
  },

  async getDashboard(req: Request<{ userClassId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const membership = await findAccessibleUserClass(req.params.userClassId);
    if (!isAdministrator(req.user)) {
      if (membership.status !== UserClassStatus.ACTIVE || membership.user.status !== UserStatus.ACTIVE) {
        return res.status(403).json({ message: "Forbidden" });
      }
      const role = await getEffectiveClassRole(req.user, membership.classId);
      if (!role) return res.status(403).json({ message: "Forbidden" });
      if (await isClosedClassForRole(membership.classId, role)) {
        return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
      }
      const isSelf = membership.userId === req.user.userId;
      const visibleClassIds = isSelf ? [] : await getVisibleClassIdsForUser(req.user.userId);
      if (!isSelf && !visibleClassIds.includes(membership.classId)) {
        return res.status(403).json({ message: "Forbidden" });
      }
    }

    const { classId, role: membershipRole, userId, userClassId } = membership;
    if (membershipRole === UserClassRole.STUDENT) {
      const canManageStudentRecords = isAdministrator(req.user)
        || await hasClassRole(req.user.userId, classId, UserClassRole.TEACHER)
        || await hasClassRole(req.user.userId, classId, UserClassRole.TEACHER_ASSISTANT);
      const [sessions, taskResults, reviews] = await Promise.all([
        prisma.session.findMany({
          where: { classId, deletedAt: null },
          select: {
            sessionId: true,
            name: true,
            description: true,
            startTime: true,
            duration: true,
            attendances: {
              where: { userClassId, deletedAt: null },
              select: { status: true, note: true },
              take: 1,
            },
          },
          orderBy: [{ startTime: "desc" }, { createdAt: "desc" }],
        }),
        prisma.taskResult.findMany({
          where: {
            userClassId,
            deletedAt: null,
            sessionContent: {
              deletedAt: null,
              session: { classId, deletedAt: null },
              content: {
                deletedAt: null,
                type: { in: [ContentType.HOMEWORK, ContentType.ASSIGNMENT, ContentType.QUIZ] },
              },
            },
          },
          select: {
            status: true,
            score: true,
            reviews: true,
            sessionContent: {
              select: {
                session: { select: { sessionId: true, name: true, startTime: true } },
                content: { select: { contentId: true, name: true, type: true, requiredScore: true } },
                order: true,
              },
            },
          },
        }),
        prisma.review.findMany({
          where: { studentId: userId, classId, deletedAt: null },
          select: {
            reviewId: true,
            content: true,
            createdAt: true,
            reviewer: { select: { userId: true, name: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
      ]);

      return res.json({
        role: membershipRole,
        canManageStudentRecords,
        attendance: sessions.map(session => ({
          session: {
            sessionId: session.sessionId,
            name: session.name,
            description: session.description,
            startTime: session.startTime,
            duration: session.duration,
          },
          status: session.attendances[0]?.status ?? AttendanceStatus.NOT_TAKEN,
          note: session.attendances[0]?.note ?? "",
        })),
        taskResults: taskResults.map(result => ({
          status: result.status,
          score: result.score,
          reviews: result.reviews,
          session: result.sessionContent.session,
          content: { ...result.sessionContent.content, order: result.sessionContent.order },
        })),
        reviews,
      });
    }

    const canManageSupport = membershipRole === UserClassRole.TEACHER_ASSISTANT
      && (isAdministrator(req.user) || await hasClassRole(req.user.userId, classId, UserClassRole.TEACHER));
    const [activeStudentCount, reviewCount, teachers, sessions] = await Promise.all([
      prisma.userClass.count({
        where: {
          classId,
          role: UserClassRole.STUDENT,
          status: UserClassStatus.ACTIVE,
          deletedAt: null,
          user: { status: UserStatus.ACTIVE, deletedAt: null },
        },
      }),
      prisma.review.count({
        where: { classId, reviewerId: userId, deletedAt: null },
      }),
      membershipRole === UserClassRole.TEACHER_ASSISTANT
        ? prisma.userClass.findMany({
          where: {
            classId,
            role: UserClassRole.TEACHER,
            status: UserClassStatus.ACTIVE,
            deletedAt: null,
            user: { status: UserStatus.ACTIVE, deletedAt: null },
          },
          select: { user: { select: { userId: true, name: true } } },
          orderBy: { createdAt: "asc" },
        })
        : Promise.resolve([]),
      prisma.session.findMany({
        where: { classId, deletedAt: null },
        select: {
          sessionId: true,
          name: true,
          description: true,
          startTime: true,
          duration: true,
          attendances: {
            where: {
              deletedAt: null,
              userClass: {
                role: UserClassRole.STUDENT,
                status: UserClassStatus.ACTIVE,
                deletedAt: null,
                user: { status: UserStatus.ACTIVE, deletedAt: null },
              },
            },
            select: { status: true },
          },
          sessionContents: {
            where: { deletedAt: null, content: { deletedAt: null } },
            select: {
              content: { select: { contentId: true, name: true, type: true } },
              taskResults: {
                where: {
                  deletedAt: null,
                  sessionContent: { deletedAt: null },
                  userClass: {
                    role: UserClassRole.STUDENT,
                    status: UserClassStatus.ACTIVE,
                    deletedAt: null,
                    user: { status: UserStatus.ACTIVE, deletedAt: null },
                  },
                },
                select: { status: true, score: true, reviews: true },
              },
            },
          },
          supportAttendances: {
            where: { userClassId },
            select: { status: true },
            take: 1,
          },
        },
        orderBy: [{ startTime: "desc" }, { createdAt: "desc" }],
      }),
    ]);

    return res.json({
      role: membershipRole,
      canManageSupport,
      activeStudentCount,
      reviewCount,
      teachers: teachers.map(({ user }) => user),
      sessions: sessions.map(session => {
        const gradingResults = session.sessionContents.flatMap(({ taskResults }) => taskResults);
        return {
          sessionId: session.sessionId,
          name: session.name,
          description: session.description,
          startTime: session.startTime,
          duration: session.duration,
          attendanceTaken: session.attendances.filter(({ status }) => status !== AttendanceStatus.NOT_TAKEN).length,
          attendanceTotal: activeStudentCount,
          gradingComplete: gradingResults.filter(({ score, reviews }) => score !== null || reviews.trim() !== "").length,
          gradingTotal: gradingResults.length,
          supportStatus: session.supportAttendances[0]?.status ?? AttendanceStatus.NOT_TAKEN,
          contents: session.sessionContents.map(({ content }) => content),
        };
      }),
    });
  },

  async exportStudentDashboard(req: Request<{ userClassId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const membership = await findAccessibleUserClass(req.params.userClassId);
    if (!isAdministrator(req.user)) {
      if (membership.status !== UserClassStatus.ACTIVE || membership.user.status !== UserStatus.ACTIVE) {
        return res.status(403).json({ message: "Forbidden" });
      }
      const role = await getEffectiveClassRole(req.user, membership.classId);
      if (!role) return res.status(403).json({ message: "Forbidden" });
      if (await isClosedClassForRole(membership.classId, role)) {
        return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
      }
      const isSelf = membership.userId === req.user.userId;
      const visibleClassIds = isSelf ? [] : await getVisibleClassIdsForUser(req.user.userId);
      if (!isSelf && !visibleClassIds.includes(membership.classId)) {
        return res.status(403).json({ message: "Forbidden" });
      }
    }
    if (membership.role !== UserClassRole.STUDENT) {
      return res.status(400).json({ message: "USER_CLASS.NOT_A_STUDENT" });
    }

    const parsedQuery = dashboardExportQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) throw new BadRequestError(parsedQuery.error.message);
    const query = parsedQuery.data;
    const { classId, userClassId, userId } = membership;
    const [sessions, taskResults, reviews] = await Promise.all([
      prisma.session.findMany({
        where: { classId, deletedAt: null },
        select: {
          sessionId: true,
          name: true,
          startTime: true,
          attendances: {
            where: { userClassId, deletedAt: null },
            select: { status: true, note: true },
            take: 1,
          },
        },
        orderBy: [{ startTime: "asc" }, { createdAt: "asc" }],
      }),
      prisma.taskResult.findMany({
        where: {
          userClassId,
          deletedAt: null,
          sessionContent: {
            deletedAt: null,
            session: { classId, deletedAt: null },
            content: {
              deletedAt: null,
              type: { in: [ContentType.HOMEWORK, ContentType.ASSIGNMENT, ContentType.QUIZ] },
            },
          },
        },
        select: {
          status: true,
          score: true,
          reviews: true,
          sessionContent: {
            select: {
              order: true,
              session: { select: { sessionId: true, name: true, startTime: true } },
              content: { select: { name: true, type: true, requiredScore: true } },
            },
          },
        },
      }),
      prisma.review.findMany({
        where: { studentId: userId, classId, deletedAt: null },
        select: {
          content: true,
          createdAt: true,
          reviewer: { select: { userId: true, name: true } },
        },
      }),
    ]);

    const matchesDateRange = (date: Date | null) =>
      !query.monthStart || !query.monthEnd
      || (date !== null && date >= query.monthStart && date < query.monthEnd);
    const attendanceRows = sessions
      .filter(session =>
        (query.sessionId === undefined || query.sessionId === session.sessionId)
        && matchesDateRange(session.startTime),
      )
      .map(session => ({
        sessionName: session.name,
        startTime: session.startTime,
        status: session.attendances[0]?.status ?? AttendanceStatus.NOT_TAKEN,
        note: session.attendances[0]?.note ?? "",
      }))
      .filter(row => query.attendanceStatus === undefined || row.status === query.attendanceStatus);

    const resultRows = taskResults
      .filter(result =>
        (query.sessionId === undefined || result.sessionContent.session.sessionId === query.sessionId)
        && matchesDateRange(result.sessionContent.session.startTime)
        && (query.contentType === undefined || result.sessionContent.content.type === query.contentType)
        && (query.taskStatus === undefined || result.status === query.taskStatus),
      )
      .sort((left, right) =>
        (left.sessionContent.session.startTime?.getTime() ?? Number.MAX_SAFE_INTEGER)
          - (right.sessionContent.session.startTime?.getTime() ?? Number.MAX_SAFE_INTEGER)
        || left.sessionContent.order - right.sessionContent.order,
      );
    const reviewRows = reviews
      .filter(review =>
        matchesDateRange(review.createdAt)
        && (query.reviewerId === undefined || review.reviewer.userId === query.reviewerId),
      )
      .sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime());

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "LMS";
    const attendanceSheet = workbook.addWorksheet("Điểm danh");
    attendanceSheet.columns = [
      { header: "Buổi học", key: "session", width: 28 },
      { header: "Ngày học", key: "startTime", width: 22 },
      { header: "Trạng thái", key: "status", width: 20 },
      { header: "Ghi chú", key: "note", width: 40 },
    ];
    for (const row of attendanceRows) {
      attendanceSheet.addRow({
        session: row.sessionName,
        startTime: row.startTime,
        status: {
          PRESENT: "Có mặt",
          ABSENT: "Vắng mặt",
          NOT_TAKEN: "Chưa điểm danh",
        }[row.status],
        note: row.note,
      });
    }
    attendanceSheet.getColumn("startTime").numFmt = "dd/mm/yyyy hh:mm";

    const resultsSheet = workbook.addWorksheet("Bài tập và kiểm tra");
    resultsSheet.columns = [
      { header: "Buổi học", key: "session", width: 28 },
      { header: "Ngày học", key: "startTime", width: 22 },
      { header: "Nội dung", key: "content", width: 32 },
      { header: "Loại", key: "type", width: 24 },
      { header: "Trạng thái", key: "status", width: 22 },
      { header: "Điểm", key: "score", width: 12 },
      { header: "Điểm yêu cầu", key: "requiredScore", width: 16 },
      { header: "Nhận xét", key: "reviews", width: 40 },
    ];
    for (const result of resultRows) {
      resultsSheet.addRow({
        session: result.sessionContent.session.name,
        startTime: result.sessionContent.session.startTime,
        content: result.sessionContent.content.name,
        type: {
          HOMEWORK: "Bài về nhà",
          ASSIGNMENT: "Bài tập",
          QUIZ: "Bài kiểm tra",
          LECTURE_MATERIAL: "Tài liệu",
        }[result.sessionContent.content.type],
        status: {
          COMPLETED: "Hoàn thành",
          PENDING: "Chưa hoàn thành",
          OVERDUE: "Quá hạn",
          NOT_TAKEN: "Chưa chấm điểm",
        }[result.status],
        score: result.score,
        requiredScore: result.sessionContent.content.requiredScore,
        reviews: result.reviews,
      });
    }
    resultsSheet.getColumn("startTime").numFmt = "dd/mm/yyyy hh:mm";

    const reviewsSheet = workbook.addWorksheet("Nhận xét");
    reviewsSheet.columns = [
      { header: "Người nhận xét", key: "reviewer", width: 28 },
      { header: "Ngày tạo", key: "createdAt", width: 22 },
      { header: "Nội dung", key: "content", width: 60 },
    ];
    for (const review of reviewRows) {
      reviewsSheet.addRow({
        reviewer: review.reviewer.name,
        createdAt: review.createdAt,
        content: review.content,
      });
    }
    reviewsSheet.getColumn("createdAt").numFmt = "dd/mm/yyyy hh:mm";

    for (const sheet of workbook.worksheets) {
      sheet.getRow(1).font = { bold: true, color: { argb: "FF334155" } };
      sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
      sheet.views = [{ state: "frozen", ySplit: 1 }];
    }
    const content = await workbook.xlsx.writeBuffer();
    return res
      .type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      .setHeader("Content-Disposition", 'attachment; filename="student-progress.xlsx"')
      .send(Buffer.from(content));
  },

  async updateSessionSupport(req: Request<{ userClassId: string; sessionId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const parsed = z.object({ status: z.enum(AttendanceStatus) }).safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);

    const membership = await findAccessibleUserClass(req.params.userClassId);
    if (membership.role !== UserClassRole.TEACHER_ASSISTANT) {
      return res.status(400).json({ message: "USER_CLASS.NOT_A_TEACHER_ASSISTANT" });
    }
    if (!isAdministrator(req.user)) {
      if (membership.status !== UserClassStatus.ACTIVE || membership.user.status !== UserStatus.ACTIVE) {
        return res.status(403).json({ message: "Forbidden" });
      }
      if (!await hasClassRole(req.user.userId, membership.classId, UserClassRole.TEACHER)) {
        return res.status(403).json({ message: "Forbidden" });
      }
    }

    const session = await prisma.session.findFirst({
      where: { sessionId: req.params.sessionId, classId: membership.classId, deletedAt: null },
      select: { sessionId: true },
    });
    if (!session) throw new NotFoundError("SESSION.NOT_FOUND");

    const support = await prisma.sessionSupport.upsert({
      where: {
        userClassId_sessionId: {
          userClassId: membership.userClassId,
          sessionId: session.sessionId,
        },
      },
      create: {
        userClassId: membership.userClassId,
        sessionId: session.sessionId,
        status: parsed.data.status,
      },
      update: { status: parsed.data.status },
      select: { status: true },
    });
    return res.json(support);
  },

  async updateStudentReview(req: Request<{ userClassId: string; reviewId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const parsed = z.object({
      content: z.string().trim().min(1).max(5000),
      month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
      reviewerId: z.uuid().optional(),
    }).safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const membership = await findAccessibleUserClass(req.params.userClassId);
    if (membership.role !== UserClassRole.STUDENT) return res.status(400).json({ message: "Not a student membership" });
    if (!isAdministrator(req.user) && (
      membership.status !== UserClassStatus.ACTIVE
      || membership.user.status !== UserStatus.ACTIVE
      || membership.class.status !== "OPEN"
    )) {
      return res.status(403).json({ message: "Forbidden" });
    }
    if (!isAdministrator(req.user)
      && !await hasClassRole(req.user.userId, membership.classId, UserClassRole.TEACHER)
      && !await hasClassRole(req.user.userId, membership.classId, UserClassRole.TEACHER_ASSISTANT)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    if (!isAdministrator(req.user)
      && parsed.data.reviewerId
      && parsed.data.reviewerId !== req.user.userId) {
      return res.status(403).json({ message: "Forbidden" });
    }
    if (!isAdministrator(req.user)
      && parsed.data.reviewerId
      && parsed.data.reviewerId !== req.user.userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const review = await prisma.review.findFirst({
      where: {
        reviewId: req.params.reviewId,
        studentId: membership.userId,
        classId: membership.classId,
        deletedAt: null,
      },
      select: { reviewId: true, reviewerId: true },
    });
    if (!review) throw new NotFoundError("REVIEW.NOT_FOUND");
    if (!isAdministrator(req.user) && review.reviewerId !== req.user.userId) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const updated = await prisma.review.update({
      where: { reviewId: review.reviewId },
      data: { content: parsed.data.content },
      select: {
        reviewId: true,
        content: true,
        createdAt: true,
        reviewer: { select: { userId: true, name: true } },
      },
    });
    return res.json(updated);
  },

  async deleteStudentReview(req: Request<{ userClassId: string; reviewId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const membership = await findAccessibleUserClass(req.params.userClassId);
    if (membership.role !== UserClassRole.STUDENT) {
      return res.status(400).json({ message: "Not a student membership" });
    }
    if (!isAdministrator(req.user) && (
      membership.status !== UserClassStatus.ACTIVE
      || membership.user.status !== UserStatus.ACTIVE
      || membership.class.status !== "OPEN"
    )) {
      return res.status(403).json({ message: "Forbidden" });
    }
    if (!isAdministrator(req.user)
      && !await hasClassRole(req.user.userId, membership.classId, UserClassRole.TEACHER)
      && !await hasClassRole(req.user.userId, membership.classId, UserClassRole.TEACHER_ASSISTANT)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const review = await prisma.review.findFirst({
      where: {
        reviewId: req.params.reviewId,
        studentId: membership.userId,
        classId: membership.classId,
        deletedAt: null,
      },
      select: { reviewId: true, reviewerId: true },
    });
    if (!review) throw new NotFoundError("REVIEW.NOT_FOUND");
    if (!isAdministrator(req.user) && review.reviewerId !== req.user.userId) {
      return res.status(403).json({ message: "Forbidden" });
    }
    await prisma.review.update({
      where: { reviewId: review.reviewId },
      data: { deletedAt: new Date() },
    });
    return res.status(204).send();
  },

  async createStudentReview(req: Request<{ userClassId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const parsed = z.object({
      content: z.string().trim().min(1).max(5000),
      month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
      reviewerId: z.uuid().optional(),
    }).safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const membership = await findAccessibleUserClass(req.params.userClassId);
    if (membership.role !== UserClassRole.STUDENT) {
      return res.status(400).json({ message: "Not a student membership" });
    }
    if (!isAdministrator(req.user) && (
      membership.status !== UserClassStatus.ACTIVE
      || membership.user.status !== UserStatus.ACTIVE
      || membership.class.status !== "OPEN"
    )) {
      return res.status(403).json({ message: "Forbidden" });
    }
    if (!isAdministrator(req.user)
      && !await hasClassRole(req.user.userId, membership.classId, UserClassRole.TEACHER)
      && !await hasClassRole(req.user.userId, membership.classId, UserClassRole.TEACHER_ASSISTANT)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    if (!isAdministrator(req.user)
      && parsed.data.reviewerId
      && parsed.data.reviewerId !== req.user.userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const [year = 0, monthNumber = 0] = (parsed.data.month ?? "").split("-").map(Number);
    const now = new Date();
    const createdAt = parsed.data.month
      ? new Date(year, monthNumber - 1, 1)
      : now;

    const created = await prisma.review.create({
      data: {
        studentId: membership.userId,
        reviewerId: parsed.data.reviewerId ?? req.user.userId,
        classId: membership.classId,
        content: parsed.data.content,
        createdAt,
      },
      select: {
        reviewId: true,
        content: true,
        createdAt: true,
        reviewer: { select: { userId: true, name: true } },
      },
    });
    return res.status(201).json(created);
  },

  async createUserClass(req: Request<{}, {}, CreateUserClassRequest>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const parsed = createUserClassRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    if (!isAdministrator(req.user)) {
      if (parsed.data.status === UserClassStatus.SUSPENDED
        || parsed.data.role !== UserClassRole.STUDENT
        || !await hasClassRole(req.user.userId, parsed.data.classId, UserClassRole.TEACHER)) {
        return res.status(403).json({ message: "Forbidden" });
      }
      const allowedClasses = await getVisibleClassIdsForUser(req.user.userId);
      if (!allowedClasses.includes(parsed.data.classId)) return res.status(403).json({ message: "Forbidden" });
    }
    const created = await UserClassService.createUserClass(parsed.data);
    return res.status(201).json({ data: stripPrivateUserData(created, req.user.userId, isAdministrator(req.user)) });
  },

  async updateUserClass(req: Request<{ userClassId: string }, {}, UpdateUserClassRequest>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (!isAdministrator(req.user)) return res.status(403).json({ message: "Forbidden" });
    const parsed = updateUserClassRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const updated = await UserClassService.updateUserClass(req.params.userClassId, parsed.data);
    return res.json({ data: stripPrivateUserData(updated, req.user.userId, isAdministrator(req.user)) });
  },

  async deleteUserClass(req: Request<{ userClassId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (!isAdministrator(req.user)) return res.status(403).json({ message: "Forbidden" });
    await UserClassService.deleteUserClass(req.params.userClassId);
    return res.status(204).send();
  },
};
