import { Request, Response } from "express";
import { ClassService } from "../service/class.service";
import { SessionService } from "../../session/service/session.service";
import { prisma } from "../../../database/client";
import { AccessRole } from "@shared/src/enums/userClass.enum";
import { classPublicSelect } from "../repository/class.select";
import { createClassRequestSchema } from "@shared/src/dto/createClass/createClassRequest";
import { updateClassRequestSchema } from "@shared/src/dto/updateClass/updateClassRequest";
import { BadRequestError } from "@/common/errors/BadRequestError";
import { NotFoundError } from "@/common/errors/NotFoundError";
import { Prisma } from "@prisma/client";
import ExcelJS from "exceljs";
import { z } from "zod";
import {
  bulkClassActionSchema,
  bulkClassStatusSchema,
  listClassesQuerySchema,
} from "@shared/src/dto/listClasses/listClassesRequest";
import { ClassStatus } from "@shared/src/enums/class.enum";
import { isClosedClassForRole } from "@/common/utils/classAccess.util";
import { getClassDirectoryIdsForUser } from "@/common/utils/classAccess.util";
import { UserClassRole, UserClassStatus } from "@shared/src/enums/userClass.enum";
import { UserStatus } from "@shared/src/enums/user.enum";
import {
  getEffectiveClassRole,
  hasAnyClassRole,
  hasClassRole,
  isAdministrator,
  getClassRolesForUser,
} from "@/common/utils/userAuthorization.util";

const classDirectoryWhere = (
  query: ReturnType<typeof listClassesQuerySchema.parse>,
  isAdmin: boolean,
  visibleClassIds: string[],
): Prisma.ClassWhereInput => ({
  AND: [
    { deletedAt: null },
    ...(query.search
      ? [{ name: { contains: query.search, mode: "insensitive" as const } }]
      : []),
    ...(query.teacherId
      ? [{ userClasses: { some: { userId: query.teacherId, role: UserClassRole.TEACHER, status: UserClassStatus.ACTIVE, deletedAt: null } } }]
      : []),
    ...(query.assistantId
      ? [{ userClasses: { some: { userId: query.assistantId, role: UserClassRole.TEACHER_ASSISTANT, status: UserClassStatus.ACTIVE, deletedAt: null } } }]
      : []),
    ...(isAdmin
      ? []
      : [{ classId: { in: visibleClassIds } }]),
    ...(!isAdmin ? [{ status: ClassStatus.OPEN }] : []),
    ...(query.status ? [{ status: query.status }] : []),
  ],
});

const classDirectorySelect = {
  ...classPublicSelect,
  userClasses: {
    where: { deletedAt: null, status: UserClassStatus.ACTIVE, user: { status: UserStatus.ACTIVE, deletedAt: null }, role: { in: [UserClassRole.TEACHER, UserClassRole.TEACHER_ASSISTANT] } },
    select: { role: true, user: { select: { userId: true, name: true } } },
    orderBy: { createdAt: "asc" as const },
  },
};

const classSessionExportQuerySchema = z.object({
  search: z.string().trim().max(200).default(""),
  startTimeFrom: z.coerce.date().optional(),
  startTimeTo: z.coerce.date().optional(),
  unassigned: z.enum(["true", "false"]).default("false"),
}).refine(
  query => (query.startTimeFrom === undefined) === (query.startTimeTo === undefined),
  { message: "Both startTimeFrom and startTimeTo are required together" },
);

const bulkDeleteClassSessionsSchema = z.object({
  sessionIds: z.array(z.string().uuid()).min(1).max(500),
});

async function getClassDirectoryRows(
  where: Prisma.ClassWhereInput,
  pagination?: { skip: number; take: number },
  currentUserId?: string,
) {
  const classes = await prisma.class.findMany({
    where,
    select: classDirectorySelect,
    orderBy: [{ name: "asc" }, { classId: "asc" }],
    ...(pagination ?? {}),
  });
  if (classes.length === 0) return [];
  const studentCounts = await prisma.userClass.groupBy({
    by: ["classId", "status"],
    where: {
      classId: { in: classes.map(({ classId }) => classId) },
      role: UserClassRole.STUDENT,
      deletedAt: null,
      user: { status: "ACTIVE", deletedAt: null },
    },
    _count: { _all: true },
  });
  const countsByClass = new Map<string, { current: number; total: number }>();
  for (const { classId, status, _count } of studentCounts) {
    const counts = countsByClass.get(classId) ?? { current: 0, total: 0 };
    counts.total += _count._all;
    if (status === UserClassStatus.ACTIVE) counts.current += _count._all;
    countsByClass.set(classId, counts);
  }
  const currentUserRoles = currentUserId
    ? await Promise.all(classes.map(async ({ classId }) => ({
      classId,
      roles: await getClassRolesForUser(currentUserId, classId),
    })))
    : [];
  const rolesByClass = new Map<string, UserClassRole[]>();
  for (const { classId, roles } of currentUserRoles) {
    rolesByClass.set(classId, roles);
  }
  return classes.map(({ userClasses, ...cls }) => ({
    ...cls,
    currentUserRoles: rolesByClass.get(cls.classId) ?? [],
    teachers: userClasses.filter(({ role }) => role === UserClassRole.TEACHER).map(({ user }) => user),
    teacherAssistants: userClasses.filter(({ role }) => role === UserClassRole.TEACHER_ASSISTANT).map(({ user }) => user),
    currentStudentCount: countsByClass.get(cls.classId)?.current ?? 0,
    totalStudentCount: countsByClass.get(cls.classId)?.total ?? 0,
  }));
}

export const classController = {
  async getClasses(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const admin = isAdministrator(req.user);
    const visibleClassIds = admin ? [] : await getClassDirectoryIdsForUser(req.user.userId);
    const classes = await prisma.class.findMany({
      where: {
        deletedAt: null,
        ...(!admin
          ? { status: ClassStatus.OPEN }
          : {}),
        ...(!admin ? { classId: { in: visibleClassIds } } : {}),
      },
      select: classPublicSelect,
    });
    res.json(classes);
  },

  async getClassDirectory(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const admin = isAdministrator(req.user);
    const visibleClassIds = admin ? [] : await getClassDirectoryIdsForUser(req.user.userId);
    const parsed = listClassesQuerySchema.safeParse(req.query);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const query = parsed.data;
    const baseWhere = classDirectoryWhere({ ...query, status: undefined }, admin, visibleClassIds);
    const where = classDirectoryWhere(query, admin, visibleClassIds);
    const [items, total, openCount, closedCount] = await Promise.all([
      getClassDirectoryRows(where, {
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }, req.user.userId),
      prisma.class.count({ where }),
      prisma.class.count({ where: { AND: [baseWhere, { status: ClassStatus.OPEN }] } }),
      prisma.class.count({ where: { AND: [baseWhere, { status: ClassStatus.CLOSED }] } }),
    ]);
    return res.json({
      items,
      page: query.page,
      pageSize: query.pageSize,
      total,
      statusCounts: { open: openCount, closed: closedCount },
    });
  },

  async getTeacherOptions(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const admin = isAdministrator(req.user);
    if (!admin && !await hasAnyClassRole(req.user.userId, [UserClassRole.TEACHER])) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const memberships = await prisma.userClass.findMany({
      where: {
        role: UserClassRole.TEACHER,
        deletedAt: null,
        status: UserClassStatus.ACTIVE,
        user: { deletedAt: null },
        ...(admin
          ? {}
          : { class: { status: ClassStatus.OPEN, userClasses: { some: { userId: req.user.userId, role: UserClassRole.TEACHER, status: UserClassStatus.ACTIVE, deletedAt: null } } } }),
      },
      select: { user: { select: { userId: true, name: true } } },
      orderBy: { user: { name: "asc" } },
    });
    return res.json([...new Map(memberships.map(({ user }) => [user.userId, user])).values()]);
  },

  async getAssistantOptions(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const admin = isAdministrator(req.user);
    if (!admin && !await hasAnyClassRole(req.user.userId, [UserClassRole.TEACHER])) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const memberships = await prisma.userClass.findMany({
      where: {
        role: UserClassRole.TEACHER_ASSISTANT,
        deletedAt: null,
        status: UserClassStatus.ACTIVE,
        user: { deletedAt: null },
        ...(admin
          ? {}
          : { class: { status: ClassStatus.OPEN, userClasses: { some: { userId: req.user.userId, role: UserClassRole.TEACHER, status: UserClassStatus.ACTIVE, deletedAt: null } } } }),
      },
      select: { user: { select: { userId: true, name: true } } },
      orderBy: { user: { name: "asc" } },
    });
    return res.json([...new Map(memberships.map(({ user }) => [user.userId, user])).values()]);
  },

  async exportClasses(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const admin = isAdministrator(req.user);
    const visibleClassIds = admin ? [] : await getClassDirectoryIdsForUser(req.user.userId);
    const parsed = listClassesQuerySchema.safeParse({ ...req.query, page: 1, pageSize: 100 });
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const where = classDirectoryWhere(parsed.data, admin, visibleClassIds);
    const classes = await getClassDirectoryRows(where);
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Lớp học");
    worksheet.columns = [
      { header: "Tên lớp học", key: "name", width: 28 },
      { header: "Giáo viên", key: "teachers", width: 32 },
      { header: "Trợ giảng", key: "teacherAssistants", width: 32 },
      { header: "Sĩ số", key: "students", width: 20 },
      { header: "Mô tả", key: "description", width: 40 },
      { header: "Học phí / buổi", key: "tuition", width: 18 },
      { header: "Trạng thái", key: "status", width: 16 },
      { header: "Ngày tạo", key: "createdAt", width: 22 },
      { header: "Cập nhật lần cuối", key: "updatedAt", width: 22 },
    ];
    for (const cls of classes) {
      worksheet.addRow({
        name: cls.name,
        teachers: cls.teachers.map(({ name }) => name).join(", "),
        teacherAssistants: cls.teacherAssistants.map(({ name }) => name).join(", "),
        students: `${cls.currentStudentCount} / ${cls.totalStudentCount}`,
        description: cls.description,
        tuition: cls.defaultTuition,
        status: cls.status,
        createdAt: cls.createdAt.toISOString(),
        updatedAt: cls.updatedAt.toISOString(),
      });
    }
    worksheet.getRow(1).font = { bold: true, color: { argb: "FF334155" } };
    worksheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFAF9FC" } };
    const content = await workbook.xlsx.writeBuffer();
    return res
      .type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      .setHeader("Content-Disposition", 'attachment; filename="classes.xlsx"')
      .send(Buffer.from(content));
  },

  async bulkUpdateStatus(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (!isAdministrator(req.user)) return res.status(403).json({ message: "Forbidden" });
    const parsed = bulkClassStatusSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const result = await prisma.class.updateMany({
      where: { classId: { in: parsed.data.classIds }, deletedAt: null },
      data: { status: parsed.data.status },
    });
    return res.json({ updated: result.count });
  },

  async bulkDeleteClasses(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (!isAdministrator(req.user)) return res.status(403).json({ message: "Forbidden" });
    const parsed = bulkClassActionSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const result = await prisma.class.updateMany({
      where: { classId: { in: parsed.data.classIds }, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    return res.json({ deleted: result.count });
  },

  async getDetailClass(req: Request<{ classId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const role = await getEffectiveClassRole(req.user, req.params.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    const cls = await ClassService.getById(req.params.classId);
    if (cls.status === ClassStatus.CLOSED && !isAdministrator(req.user)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }
    const currentUserRoles = isAdministrator(req.user)
      ? []
      : await getClassRolesForUser(req.user.userId, req.params.classId);
    res.json({ ...cls, currentUserRoles });
  },

  async createSchedule(req: Request<{ classId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const parsed = z.object({
      weekday: z.coerce.number().int().min(0).max(6),
      startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      duration: z.coerce.number().int().min(1).max(1440),
    }).safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    if (!isAdministrator(req.user)
      && !await hasClassRole(req.user.userId, req.params.classId, UserClassRole.TEACHER)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const schedule = await prisma.schedule.create({
      data: { classId: req.params.classId, ...parsed.data },
    });
    return res.status(201).json(schedule);
  },

  async updateSchedule(req: Request<{ classId: string; scheduleId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const parsed = z.object({
      weekday: z.coerce.number().int().min(0).max(6),
      startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      duration: z.coerce.number().int().min(1).max(1440),
    }).safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    if (!isAdministrator(req.user)
      && !await hasClassRole(req.user.userId, req.params.classId, UserClassRole.TEACHER)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const schedule = await prisma.schedule.findFirst({
      where: { scheduleId: req.params.scheduleId, classId: req.params.classId },
      select: { scheduleId: true },
    });
    if (!schedule) throw new NotFoundError("SCHEDULE.NOT_FOUND");
    const updated = await prisma.schedule.update({
      where: { scheduleId: schedule.scheduleId },
      data: parsed.data,
    });
    return res.json(updated);
  },

  async deleteSchedule(req: Request<{ classId: string; scheduleId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (!isAdministrator(req.user)
      && !await hasClassRole(req.user.userId, req.params.classId, UserClassRole.TEACHER)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const schedule = await prisma.schedule.findFirst({
      where: { scheduleId: req.params.scheduleId, classId: req.params.classId },
      select: { scheduleId: true },
    });
    if (!schedule) throw new NotFoundError("SCHEDULE.NOT_FOUND");
    await prisma.schedule.delete({ where: { scheduleId: schedule.scheduleId } });
    return res.status(204).send();
  },

  async getTeachers(req: Request<{ classId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const role = await getEffectiveClassRole(req.user, req.params.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (await isClosedClassForRole(req.params.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }
    const admin = isAdministrator(req.user);
    const teachers = await prisma.userClass.findMany({
      where: {
        classId: req.params.classId,
        role: UserClassRole.TEACHER,
        deletedAt: null,
        status: UserClassStatus.ACTIVE,
        user: { deletedAt: null, ...(admin ? {} : { status: UserStatus.ACTIVE }) },
      },
      select: {
        userClassId: true,
        createdAt: true,
        user: { select: { userId: true, name: true } },
      },
      orderBy: { createdAt: "asc" },
    });
    return res.json(teachers);
  },

  async getTeacherAssistants(req: Request<{ classId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const role = await getEffectiveClassRole(req.user, req.params.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (await isClosedClassForRole(req.params.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }
    const admin = isAdministrator(req.user);
    const assistants = await prisma.userClass.findMany({
      where: {
        classId: req.params.classId,
        role: UserClassRole.TEACHER_ASSISTANT,
        deletedAt: null,
        status: UserClassStatus.ACTIVE,
        user: { deletedAt: null, ...(admin ? {} : { status: UserStatus.ACTIVE }) },
      },
      select: {
        userClassId: true,
        createdAt: true,
        user: { select: { userId: true, name: true } },
      },
      orderBy: { createdAt: "asc" },
    });
    return res.json(assistants);
  },

  async getStudents(req: Request<{ classId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const role = await getEffectiveClassRole(req.user, req.params.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (await isClosedClassForRole(req.params.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }
    const students = await prisma.userClass.findMany({
      where: {
        classId: req.params.classId,
        role: UserClassRole.STUDENT,
        deletedAt: null,
        status: UserClassStatus.ACTIVE,
        user: { deletedAt: null, status: UserStatus.ACTIVE },
      },
      select: {
        userClassId: true,
        enrolledAt: true,
        user: { select: { userId: true, name: true } },
      },
      orderBy: { enrolledAt: "asc" },
    });
    return res.json(students);
  },

  async getReviews(req: Request<{ classId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const role = await getEffectiveClassRole(req.user, req.params.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (!isAdministrator(req.user)
      && role !== UserClassRole.TEACHER
      && role !== UserClassRole.TEACHER_ASSISTANT) {
      return res.status(403).json({ message: "Forbidden" });
    }
    if (await isClosedClassForRole(req.params.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }

    const now = new Date();
    const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const parsed = z.object({
      month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).default(defaultMonth),
      reviewerId: z.uuid().optional(),
      studentId: z.uuid().optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(10),
    }).safeParse(req.query);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const { month, reviewerId, studentId, page, pageSize } = parsed.data;
    const [year = 0, monthNumber = 0] = month.split("-").map(Number);
    const start = new Date(year, monthNumber - 1, 1);
    const end = new Date(year, monthNumber, 1);
    const activeStudentWhere: Prisma.UserClassWhereInput = {
      classId: req.params.classId,
      role: UserClassRole.STUDENT,
      status: UserClassStatus.ACTIVE,
      deletedAt: null,
      user: { status: UserStatus.ACTIVE, deletedAt: null },
      ...(studentId ? { userId: studentId } : {}),
    };
    const [activeStudents, reviewers] = await Promise.all([
      prisma.userClass.findMany({
        where: activeStudentWhere,
        select: {
          userClassId: true,
          userId: true,
          user: { select: { name: true } },
        },
        orderBy: { user: { name: "asc" } },
      }),
      prisma.userClass.findMany({
        where: {
          classId: req.params.classId,
          role: { in: [UserClassRole.TEACHER, UserClassRole.TEACHER_ASSISTANT] },
          status: UserClassStatus.ACTIVE,
          deletedAt: null,
          user: { status: UserStatus.ACTIVE, deletedAt: null },
        },
        select: {
          userId: true,
          user: { select: { name: true } },
        },
        orderBy: { user: { name: "asc" } },
      }),
    ]);
    const reviewWhere = {
      classId: req.params.classId,
      createdAt: { gte: start, lt: end },
      deletedAt: null,
      ...(reviewerId ? { reviewerId } : {}),
      ...(studentId ? { studentId } : {}),
    };
    const [reviews, reviewTotal] = await Promise.all([
      prisma.review.findMany({
        where: reviewWhere,
        select: {
          reviewId: true,
          studentId: true,
          content: true,
          createdAt: true,
          reviewer: { select: { userId: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.review.count({ where: reviewWhere }),
    ]);
    const reviewPairs = await prisma.review.findMany({
      where: {
        classId: req.params.classId,
        createdAt: { gte: start, lt: end },
        deletedAt: null,
        ...(studentId ? { studentId } : {}),
        ...(reviewerId ? { reviewerId } : {}),
      },
      select: { studentId: true, reviewerId: true },
    });
    const reviewedPairs = new Set(
      reviewPairs.map(({ studentId: id, reviewerId: reviewer }) => `${id}:${reviewer}`),
    );
    const unreviewedPairs = activeStudents.flatMap(student =>
      reviewers
        .filter(reviewer => reviewerId === undefined || reviewer.userId === reviewerId)
        .filter(reviewer => !reviewedPairs.has(`${student.userId}:${reviewer.userId}`))
        .map(reviewer => ({
          userClassId: student.userClassId,
          userId: student.userId,
          name: student.user.name,
          reviewer: { userId: reviewer.userId, name: reviewer.user.name },
        })),
    );
    const unreviewedTotal = unreviewedPairs.length;
    const pagedUnreviewed = unreviewedPairs.slice(
      (page - 1) * pageSize,
      page * pageSize,
    );
    const activeStudentMap = new Map(
      activeStudents.map(student => [student.userId, student]),
    );
    const reviewedStudentIds = new Set(
      reviewPairs.map(({ studentId: id }) => id),
    );

    return res.json({
      items: reviews.map(review => {
        const student = activeStudentMap.get(review.studentId);
        return {
          userClassId: student?.userClassId ?? "",
          userId: review.studentId,
          name: student?.user.name ?? "Học sinh",
          review: {
            reviewId: review.reviewId,
            content: review.content,
            createdAt: review.createdAt,
            reviewer: review.reviewer,
          },
        };
      }),
      page,
      pageSize,
      total: reviewTotal,
      reviewedCount: reviewedStudentIds.size,
      studentTotal: activeStudents.length,
      reviewers: reviewers.map(({ userId, user }) => ({ userId, name: user.name })),
      students: activeStudents.map(({ userId, user }) => ({ userId, name: user.name })),
      unreviewed: pagedUnreviewed,
      unreviewedTotal,
    });
  },

  async exportReviews(req: Request<{ classId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const role = await getEffectiveClassRole(req.user, req.params.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (!isAdministrator(req.user)
      && role !== UserClassRole.TEACHER
      && role !== UserClassRole.TEACHER_ASSISTANT) {
      return res.status(403).json({ message: "Forbidden" });
    }
    if (await isClosedClassForRole(req.params.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }

    const now = new Date();
    const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const parsed = z.object({
      month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).default(defaultMonth),
      reviewerId: z.uuid().optional(),
      studentId: z.uuid().optional(),
    }).safeParse(req.query);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const { month, reviewerId, studentId } = parsed.data;
    const [year = 0, monthNumber = 0] = month.split("-").map(Number);
    const start = new Date(year, monthNumber - 1, 1);
    const end = new Date(year, monthNumber, 1);
    const reviewWhere = {
      classId: req.params.classId,
      createdAt: { gte: start, lt: end },
      deletedAt: null,
      ...(reviewerId ? { reviewerId } : {}),
      ...(studentId ? { studentId } : {}),
    };
    const [reviews, activeStudents, reviewers] = await Promise.all([
      prisma.review.findMany({
        where: reviewWhere,
        select: {
          content: true,
          createdAt: true,
          student: { select: { userId: true, name: true } },
          reviewer: { select: { userId: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.userClass.findMany({
        where: {
          classId: req.params.classId,
          role: UserClassRole.STUDENT,
          status: UserClassStatus.ACTIVE,
          deletedAt: null,
          user: { status: UserStatus.ACTIVE, deletedAt: null },
          ...(studentId ? { userId: studentId } : {}),
        },
        select: {
          userId: true,
          user: { select: { name: true } },
        },
        orderBy: { user: { name: "asc" } },
      }),
      prisma.userClass.findMany({
        where: {
          classId: req.params.classId,
          role: { in: [UserClassRole.TEACHER, UserClassRole.TEACHER_ASSISTANT] },
          status: UserClassStatus.ACTIVE,
          deletedAt: null,
          user: { status: UserStatus.ACTIVE, deletedAt: null },
        },
        select: { userId: true, user: { select: { name: true } } },
        orderBy: { user: { name: "asc" } },
      }),
    ]);
    const reviewedPairs = new Set(
      reviews.map(review => `${review.student.userId}:${review.reviewer.userId}`),
    );
    const unreviewedPairs = activeStudents.flatMap(student =>
      reviewers
        .filter(reviewer => reviewerId === undefined || reviewer.userId === reviewerId)
        .filter(reviewer => !reviewedPairs.has(`${student.userId}:${reviewer.userId}`))
        .map(reviewer => ({
          student: student.user.name,
          reviewer: reviewer.user.name,
        })),
    );

    const workbook = new ExcelJS.Workbook();
    const reviewSheet = workbook.addWorksheet("Nhận xét");
    reviewSheet.columns = [
      { header: "Học sinh", key: "student", width: 28 },
      { header: "Người nhận xét", key: "reviewer", width: 28 },
      { header: "Nội dung nhận xét", key: "content", width: 52 },
      { header: "Ngày nhận xét", key: "createdAt", width: 24 },
    ];
    for (const review of reviews) {
      reviewSheet.addRow({
        student: review.student.name,
        reviewer: review.reviewer.name,
        content: review.content,
        createdAt: review.createdAt,
      });
    }
    reviewSheet.getColumn("createdAt").numFmt = "dd/mm/yyyy hh:mm";

    const unreviewedSheet = workbook.addWorksheet("Chưa nhận xét");
    unreviewedSheet.columns = [
      { header: "Học sinh", key: "student", width: 28 },
      { header: "Người nhận xét", key: "reviewer", width: 28 },
    ];
    for (const pair of unreviewedPairs) unreviewedSheet.addRow(pair);

    const content = await workbook.xlsx.writeBuffer();
    return res
      .type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      .setHeader("Content-Disposition", 'attachment; filename="class-reviews.xlsx"')
      .send(Buffer.from(content));
  },

  async getSessions(req: Request<{ classId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const role = await getEffectiveClassRole(req.user, req.params.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (await isClosedClassForRole(req.params.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }
    const sessions = await SessionService.getByClassId(req.params.classId);
    res.json(sessions);
  },

  async exportSessions(req: Request<{ classId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const role = await getEffectiveClassRole(req.user, req.params.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (await isClosedClassForRole(req.params.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }

    const parsed = classSessionExportQuerySchema.safeParse(req.query);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const { search, startTimeFrom, startTimeTo, unassigned } = parsed.data;
    const normalizedSearch = search.toLocaleLowerCase();
    const sessions = (await SessionService.getByClassId(req.params.classId))
      .filter(session => {
        if (normalizedSearch && !session.name.toLocaleLowerCase().includes(normalizedSearch)) return false;
        if (unassigned === "true") return session.startTime === null;
        if (startTimeFrom && startTimeTo) {
          return session.startTime !== null
            && session.startTime >= startTimeFrom
            && session.startTime < startTimeTo;
        }
        return true;
      })
      .sort((left, right) => {
        if (left.startTime === null) return right.startTime === null ? 0 : -1;
        if (right.startTime === null) return 1;
        return right.startTime.getTime() - left.startTime.getTime();
      });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Buổi học");
    worksheet.columns = [
      { header: "Tên buổi học", key: "name", width: 32 },
      { header: "Thời gian", key: "startTime", width: 24 },
      { header: "Thời lượng (phút)", key: "duration", width: 20 },
      { header: "Mô tả", key: "description", width: 48 },
      { header: "Ngày tạo", key: "createdAt", width: 24 },
      { header: "Cập nhật lần cuối", key: "updatedAt", width: 24 },
    ];
    for (const session of sessions) {
      worksheet.addRow({
        name: session.name,
        startTime: session.startTime?.toISOString() ?? "Chưa xếp lịch",
        duration: session.duration,
        description: session.description,
        createdAt: session.createdAt.toISOString(),
        updatedAt: session.updatedAt.toISOString(),
      });
    }
    worksheet.getRow(1).font = { bold: true, color: { argb: "FF334155" } };
    worksheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
    const content = await workbook.xlsx.writeBuffer();
    return res
      .type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      .setHeader("Content-Disposition", 'attachment; filename="class-sessions.xlsx"')
      .send(Buffer.from(content));
  },

  async bulkDeleteSessions(req: Request<{ classId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (!isAdministrator(req.user) &&
      !await hasClassRole(req.user.userId, req.params.classId, UserClassRole.TEACHER)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const parsed = bulkDeleteClassSessionsSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const result = await prisma.session.updateMany({
      where: {
        sessionId: { in: parsed.data.sessionIds },
        classId: req.params.classId,
        deletedAt: null,
      },
      data: { deletedAt: new Date() },
    });
    return res.json({ deleted: result.count });
  },


  async createClass(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (!isAdministrator(req.user)) return res.status(403).json({ message: "Forbidden" });
    const parsed = createClassRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const result = await ClassService.create(parsed.data);
    return res.status(201).json(result);
  },

  async updateClass(req: Request, res: Response) {
    const classId = req.params.classId;
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (!isAdministrator(req.user)) return res.status(403).json({ message: "Forbidden" });
    const parsed = updateClassRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const result = await ClassService.update(String(classId), parsed.data);
    return res.json(result);
  },

  async deleteClass(req: Request, res: Response) {
    const classId = req.params.classId;
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (!isAdministrator(req.user)) return res.status(403).json({ message: "Forbidden" });
    await ClassService.delete(String(classId));
    return res.status(204).send();
  },
};