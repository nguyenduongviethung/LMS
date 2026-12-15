import { Request, Response } from "express";
import { z } from "zod";
import { UserService } from "../service/user.service";
import { CreateUserRequest } from "@shared/src/dto/createUser/createUserRequest";
import { UpdateUserRequest } from "@shared/src/dto/updateUser/updateUserRequest";
import { prisma } from "../../../database/client";
import { AccessRole } from "@shared/src/enums/userClass.enum";
import { UserClassRole, UserClassStatus } from "@shared/src/enums/userClass.enum";
import { UserRole, UserStatus } from "@shared/src/enums/user.enum";
import { ClassStatus } from "@shared/src/enums/class.enum";
import { createUserRequestSchema } from "@shared/src/dto/createUser/createUserRequest";
import { updateUserRequestSchema } from "@shared/src/dto/updateUser/updateUserRequest";
import { BadRequestError } from "@/common/errors/BadRequestError";
import { GetUsersResponse } from "@shared/src/dto/getUsers/getUsersResponse";
import { GetUserClassResponse } from "@shared/src/dto/getUserClass/getUserClassResponse";
import { NotFoundError } from "@/common/errors/NotFoundError";
import { updateUserStatusRequestSchema } from "@shared/src/dto/updateUserStatus/updateUserStatusRequest";
import { AttendanceStatus } from "@shared/src/enums/attendance.enum";
import { TaskResultStatus } from "@shared/src/enums/taskResult.enum";
import { ContentType } from "@shared/src/enums/content.enum";
import { listUsersQuerySchema, bulkUserActionSchema, bulkUserStatusSchema } from "@shared/src/dto/listUsers/listUsersRequest";
import { changePasswordRequestSchema } from "@shared/src/dto/changePassword/changePasswordRequest";
import { Prisma } from "@prisma/client";
import ExcelJS from "exceljs";
import { pipeline } from "node:stream/promises";
import { randomUUID } from "node:crypto";
import { FileStorageService } from "@/services/fileStorage.service";
import { UserRepository } from "../repository/user.repository";
import { getClassDirectoryIdsForUser, getVisibleClassIdsForUser } from "@/common/utils/classAccess.util";
import { userClassPublicSelect } from "../../userClass/repository/userClass.select";

const userListWhere = (query: ReturnType<typeof listUsersQuerySchema.parse>): Prisma.UserWhereInput => ({
  deletedAt: null,
  ...(query.search
    ? {
      OR: [
        { name: { contains: query.search, mode: "insensitive" } },
        { email: { contains: query.search, mode: "insensitive" } },
        { phone: { contains: query.search, mode: "insensitive" } },
      ],
    }
    : {}),
  ...(query.role ? { role: query.role } : {}),
  ...(query.organization
    ? {
      AND: [{
        OR: [
          { studyPlace: { contains: query.organization, mode: "insensitive" } },
          { workPlace: { contains: query.organization, mode: "insensitive" } },
        ],
      }],
    }
    : {}),
});

const parseUserListQuery = (req: Request) => {
  const parsed = listUsersQuerySchema.safeParse(req.query);
  if (!parsed.success) throw new BadRequestError(parsed.error.message);
  return parsed.data;
};

const userListSelect = {
  userId: true,
  name: true,
  email: true,
  phone: true,
  birthDate: true,
  studyPlace: true,
  workPlace: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
};

const userClassesWhere = (classIds: string[]): Prisma.UserWhereInput => ({
  userClasses: {
    some: {
      classId: { in: classIds },
      role: UserClassRole.STUDENT,
      status: UserClassStatus.ACTIVE,
      deletedAt: null,
      class: { status: "OPEN", deletedAt: null },
    },
  },
});

export const userController = {
  async getUsers(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const { userId, role } = req.user;
    const query = parseUserListQuery(req);
    const visibleClassIds = role === UserRole.ADMIN ? [] : await getVisibleClassIdsForUser(userId);
    const accessWhere = role === UserRole.ADMIN
      ? {}
      : { ...userClassesWhere(visibleClassIds), status: UserStatus.ACTIVE };
    if (role !== UserRole.ADMIN && await prisma.user.count({
      where: { deletedAt: null, ...accessWhere },
    }) === 0) {
      throw new NotFoundError("USER.NO_VISIBLE_USERS");
    }
    const baseWhere: Prisma.UserWhereInput = {
      AND: [userListWhere(query), accessWhere],
    };
    const status = role === UserRole.ADMIN ? query.status : UserStatus.ACTIVE;
    const where: Prisma.UserWhereInput = { ...baseWhere, status };
    const [users, total, activeCount, suspendedCount] = await Promise.all([
      prisma.user.findMany({
        where,
        select: userListSelect,
        orderBy: [{ name: "asc" }, { userId: "asc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.user.count({ where }),
      prisma.user.count({ where: { ...baseWhere, status: "ACTIVE" } }),
      prisma.user.count({ where: { ...baseWhere, status: "SUSPENDED" } }),
    ]);
    return res.json({
      items: users.map(user => GetUsersResponse.from(user, true)),
      page: query.page,
      pageSize: query.pageSize,
      total,
      statusCounts: { active: activeCount, suspended: suspendedCount },
    });
  },

  async exportUsers(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const query = parseUserListQuery(req);
    const visibleClassIds = req.user.role === UserRole.ADMIN ? [] : await getVisibleClassIdsForUser(req.user.userId);
    if (req.user.role !== UserRole.ADMIN && await prisma.user.count({
      where: { deletedAt: null, ...userClassesWhere(visibleClassIds) },
    }) === 0) {
      throw new NotFoundError("USER.NO_VISIBLE_USERS");
    }
    const users = await prisma.user.findMany({
      where: { AND: [
        userListWhere(query),
        ...(req.user.role === UserRole.ADMIN ? [] : [userClassesWhere(visibleClassIds)]),
        { status: req.user.role === UserRole.ADMIN ? query.status : UserStatus.ACTIVE },
      ] },
      select: userListSelect,
      orderBy: [{ name: "asc" }, { userId: "asc" }],
    });
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Người dùng");
    worksheet.columns = [
      { header: "Họ và tên", key: "name", width: 28 },
      { header: "Email", key: "email", width: 32 },
      { header: "Số điện thoại", key: "phone", width: 18 },
      { header: "Nơi học tập", key: "studyPlace", width: 28 },
      { header: "Nơi làm việc", key: "workPlace", width: 28 },
      { header: "Vai trò", key: "role", width: 20 },
      { header: "Trạng thái", key: "status", width: 16 },
      { header: "Ngày tạo", key: "createdAt", width: 22 },
      { header: "Cập nhật lần cuối", key: "updatedAt", width: 22 },
    ];
    for (const user of users) {
      worksheet.addRow({
        name: user.name,
        email: user.email,
        phone: user.phone,
        studyPlace: user.studyPlace,
        workPlace: user.workPlace,
        role: user.role,
        status: user.status,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      });
    }
    worksheet.getRow(1).font = { bold: true, color: { argb: "FF334155" } };
    worksheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
    const content = await workbook.xlsx.writeBuffer();
    res
      .type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      .setHeader("Content-Disposition", 'attachment; filename="users.xlsx"')
      .send(Buffer.from(content));
  },

  async getOrganizations(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const classRoles = await UserRepository.getClassRoles(req.user.userId);
    if (req.user.role !== UserRole.ADMIN &&
      !classRoles.some(role => role === UserClassRole.TEACHER || role === UserClassRole.TEACHER_ASSISTANT)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const visibleClassIds = req.user.role === AccessRole.ADMIN
      ? []
      : await getVisibleClassIdsForUser(req.user.userId);
    const accessWhere = req.user.role === AccessRole.ADMIN
      ? {}
      : { ...userClassesWhere(visibleClassIds), status: UserStatus.ACTIVE };
    if (req.user.role !== AccessRole.ADMIN && await prisma.user.count({
      where: { deletedAt: null, ...accessWhere },
    }) === 0) {
      throw new NotFoundError("USER.NO_VISIBLE_USERS");
    }
    const [studyPlaces, workPlaces] = await Promise.all([
      prisma.user.findMany({
        where: { deletedAt: null, ...accessWhere },
        select: { studyPlace: true },
        distinct: ["studyPlace"],
      }),
      prisma.user.findMany({
        where: { deletedAt: null, ...accessWhere },
        select: { workPlace: true },
        distinct: ["workPlace"],
      }),
    ]);
    return res.json([...new Set([...studyPlaces.map(({ studyPlace }) => studyPlace), ...workPlaces.map(({ workPlace }) => workPlace)].filter(Boolean))]
      .sort((left, right) => left.localeCompare(right, "vi")));
  },

  async bulkUpdateStatus(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (req.user.role !== AccessRole.ADMIN) return res.status(403).json({ message: "Forbidden" });
    const parsed = bulkUserStatusSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    if (parsed.data.userIds.includes(req.user.userId)) {
      throw new BadRequestError("ADMIN.SELF_SUSPEND_NOT_ALLOWED");
    }
    const result = await prisma.user.updateMany({
      where: { userId: { in: parsed.data.userIds }, deletedAt: null },
      data: { status: parsed.data.status, ...(parsed.data.status === "SUSPENDED" ? { refreshToken: null } : {}) },
    });
    return res.json({ updated: result.count });
  },

  async bulkDeleteUsers(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (req.user.role !== AccessRole.ADMIN) return res.status(403).json({ message: "Forbidden" });
    const parsed = bulkUserActionSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    if (parsed.data.userIds.includes(req.user.userId)) {
      throw new BadRequestError("ADMIN.SELF_DELETE_NOT_ALLOWED");
    }
    const result = await prisma.user.updateMany({
      where: { userId: { in: parsed.data.userIds }, deletedAt: null },
      data: { deletedAt: new Date(), refreshToken: null },
    });
    return res.json({ deleted: result.count });
  },

  async changePassword(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const parsed = changePasswordRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    await UserService.changePassword(req.user.userId, parsed.data.currentPassword, parsed.data.newPassword);
    return res.status(204).send();
  },

  async uploadAvatar(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const targetUserId = req.params.userId ?? req.user.userId;
    if (req.user.role !== AccessRole.ADMIN && targetUserId !== req.user.userId) {
      return res.status(403).json({ message: "Forbidden" });
    }
    if (!req.file) throw new BadRequestError("USER.AVATAR_REQUIRED");
    const signatures: Record<string, (buffer: Buffer) => boolean> = {
      "image/jpeg": buffer => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
      "image/png": buffer => buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
      "image/webp": buffer => buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP",
    };
    if (!signatures[req.file.mimetype]?.(req.file.buffer)) {
      throw new BadRequestError("USER.INVALID_AVATAR");
    }
    const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[req.file.mimetype]!;
    const newKey = `avatars/${targetUserId}/${randomUUID()}.${extension}`;
    await FileStorageService.uploadToKey(newKey, req.file.buffer, req.file.originalname, req.file.mimetype);
    let oldKey: string | null = null;
    try {
      const current = await UserRepository.findAvatar(targetUserId);
      oldKey = current?.avatarKey ?? null;
      await prisma.user.update({
        where: { userId: targetUserId },
        data: { avatarKey: newKey, avatarContentType: req.file.mimetype },
      });
    } catch (error) {
      try {
        await FileStorageService.delete(newKey);
      } catch (cleanupError) {
        console.error("Failed to remove uploaded avatar after database error", cleanupError);
      }
      throw error;
    }
    if (oldKey) {
      try {
        await FileStorageService.delete(oldKey);
      } catch (error) {
        console.error("Failed to remove replaced user avatar from object storage", error);
      }
    }
    return res.status(204).send();
  },

  async deleteAvatar(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const targetUserId = req.params.userId ?? req.user.userId;
    if (req.user.role !== AccessRole.ADMIN && targetUserId !== req.user.userId) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const avatar = await UserRepository.findAvatar(targetUserId);
    if (!avatar) return res.status(204).send();
    await prisma.user.update({
      where: { userId: targetUserId },
      data: { avatarKey: null, avatarContentType: null },
    });
    try {
      await FileStorageService.delete(avatar.avatarKey);
    } catch (error) {
      console.error("Failed to remove deleted user avatar from object storage", error);
    }
    return res.status(204).send();
  },

  async getAvatar(req: Request<{ userId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const targetUserId = req.params.userId;
    if (req.user.role !== AccessRole.ADMIN && req.user.userId !== targetUserId) {
      const classIds = await getVisibleClassIdsForUser(req.user.userId);
      if (!classIds.length || !await prisma.user.count({
        where: { userId: targetUserId, status: UserStatus.ACTIVE, deletedAt: null, ...userClassesWhere(classIds) },
      })) {
        return res.status(403).json({ message: "Forbidden" });
      }
    }
    const avatar = await UserRepository.findAvatar(targetUserId);
    if (!avatar) throw new NotFoundError("USER.AVATAR_NOT_FOUND");
    res.setHeader("Content-Type", avatar.avatarContentType);
    res.setHeader("Cache-Control", "private, max-age=300");
    await pipeline(await FileStorageService.download(avatar.avatarKey), res);
  },

  async getDetailUser(req: Request<{ userId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const userId = req.params.userId;
    if (req.user.role !== UserRole.ADMIN && req.user.userId !== userId) {
      const classIds = await getVisibleClassIdsForUser(req.user.userId);
      if (!classIds.length || !await prisma.user.count({
        where: { userId, status: UserStatus.ACTIVE, deletedAt: null, ...userClassesWhere(classIds) },
      })) return res.status(403).json({ message: "Forbidden" });
    }

    const user = await UserService.getDetailUser(req.user, userId);
    const memberships = await prisma.userClass.findMany({
      where: { userId, deletedAt: null, class: { deletedAt: null } },
      select: { userClassId: true, role: true, classId: true, enrolledAt: true, status: true },
      orderBy: { enrolledAt: "asc" },
    });
    const studentMembershipIds = memberships
      .filter(({ role, status }) => role === UserClassRole.STUDENT && status === UserClassStatus.ACTIVE)
      .map(({ userClassId }) => userClassId);
    let studyProgress;
    if (studentMembershipIds.length) {
      const [attendanceCounts, taskResultCounts] = await Promise.all([
        prisma.attendance.groupBy({
          by: ["status"],
          where: { userClassId: { in: studentMembershipIds }, deletedAt: null, session: { deletedAt: null } },
          _count: { _all: true },
        }),
        prisma.taskResult.groupBy({
          by: ["status"],
          where: {
            userClassId: { in: studentMembershipIds },
            deletedAt: null,
            sessionContent: {
              deletedAt: null,
              session: { deletedAt: null },
              content: {
                deletedAt: null,
                type: { in: [ContentType.ASSIGNMENT, ContentType.HOMEWORK, ContentType.QUIZ] },
              },
            },
          },
          _count: { _all: true },
        }),
      ]);
      const count = <T extends { status: string; _count: { _all: number } }>(records: T[], status: string) =>
        records.find(record => record.status === status)?._count._all ?? 0;
      const present = count(attendanceCounts, AttendanceStatus.PRESENT);
      const absent = count(attendanceCounts, AttendanceStatus.ABSENT);
      studyProgress = {
        attendancePresent: present,
        attendanceRecorded: present + absent,
        tasksCompleted: count(taskResultCounts, TaskResultStatus.COMPLETED),
        tasksStarted: taskResultCounts
          .filter(({ status }) => status !== TaskResultStatus.NOT_TAKEN)
          .reduce((total, { _count }) => total + _count._all, 0),
      };
    }

    const response = {
      ...user,
      ...(studyProgress ? { studyProgress } : {}),
    };
    if (req.user.role !== UserRole.ADMIN && req.user.userId !== userId) {
      const { email: _email, phone: _phone, ...publicUser } = response;
      return res.json(publicUser);
    }
    return res.json(response);
  },

  async getClasses(req: Request<{ userId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const userId = req.params.userId;

    const pagination = z.object({
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(10),
    }).safeParse(req.query);
    if (!pagination.success) throw new BadRequestError(pagination.error.message);
    const { page, pageSize } = pagination.data;
    const isAdmin = req.user.role === UserRole.ADMIN;
    const visibleClassIds = isAdmin ? [] : await getClassDirectoryIdsForUser(req.user.userId);
    if (!isAdmin && visibleClassIds.length === 0) {
      return res.json({
        items: [],
        page,
        pageSize,
        total: 0,
        statusCounts: { active: 0, suspended: 0 },
      });
    }
    const requestedStatus = isAdmin
      ? z.enum(UserClassStatus).default(UserClassStatus.ACTIVE).safeParse(req.query.status)
      : { success: true as const, data: UserClassStatus.ACTIVE };
    if (!requestedStatus.success) throw new BadRequestError("Invalid user class status");
    const where: Prisma.UserClassWhereInput = {
      userId,
      deletedAt: null,
      ...(isAdmin ? { status: requestedStatus.data } : { status: UserClassStatus.ACTIVE }),
      ...(isAdmin ? {} : { classId: { in: visibleClassIds } }),
      user: { ...(isAdmin ? {} : { status: UserStatus.ACTIVE }), deletedAt: null },
      class: { status: ClassStatus.OPEN, deletedAt: null },
    };
    const countWhere: Prisma.UserClassWhereInput = {
      userId,
      deletedAt: null,
      ...(isAdmin ? {} : { status: UserClassStatus.ACTIVE, classId: { in: visibleClassIds } }),
      user: { ...(isAdmin ? {} : { status: UserStatus.ACTIVE }), deletedAt: null },
      class: { status: ClassStatus.OPEN, deletedAt: null },
    };
    const [memberships, total] = await Promise.all([
      prisma.userClass.findMany({
        where,
        select: userClassPublicSelect,
        orderBy: [{ enrolledAt: "desc" }, { userClassId: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.userClass.count({ where }),
    ]);
    const [activeCount, suspendedCount, classCounts] = await Promise.all([
      prisma.userClass.count({ where: { ...countWhere, status: UserClassStatus.ACTIVE } }),
      prisma.userClass.count({ where: { ...countWhere, status: UserClassStatus.SUSPENDED } }),
      memberships.length
      ? await prisma.userClass.groupBy({
        by: ["classId"],
        where: {
          classId: { in: memberships.map(({ classId }) => classId) },
          status: UserClassStatus.ACTIVE,
          deletedAt: null,
          user: { status: "ACTIVE", deletedAt: null },
          class: { status: "OPEN", deletedAt: null },
        },
        _count: { _all: true },
      })
      : Promise.resolve([]),
    ]);
    const countByClass = new Map(classCounts.map(({ classId, _count }) => [classId, _count._all]));
    const items = memberships.map(membership => ({
      ...GetUserClassResponse.from(membership, true),
      classUserCount: countByClass.get(membership.classId) ?? 0,
    }));
    return res.json({
      items,
      page,
      pageSize,
      total,
      statusCounts: { active: activeCount, suspended: suspendedCount },
    });
  },

  async createUser(req: Request<{}, {}, CreateUserRequest>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (req.user.role !== AccessRole.ADMIN) return res.status(403).json({ message: 'Forbidden' });
    const parsed = createUserRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const created = await UserService.createUser(req.user, parsed.data);
    return res.status(201).json({ data: created });
  },

  async updateUser(req: Request<{ userId: string }, {}, UpdateUserRequest>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (req.user.role !== AccessRole.ADMIN && req.user.userId !== req.params.userId) return res.status(403).json({ message: 'Forbidden' });
    const parsed = updateUserRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    if (req.user.role !== UserRole.ADMIN && parsed.data.role !== undefined) {
      throw new BadRequestError("USER.ROLE_CHANGE_FORBIDDEN");
    }
    const updated = await UserService.updateUser(req.user, req.params.userId, parsed.data);
    return res.json({ data: updated });
  },

  async updateStatus(req: Request<{ userId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (req.user.role !== AccessRole.ADMIN) return res.status(403).json({ message: "Forbidden" });
    if (req.user.userId === req.params.userId) {
      throw new BadRequestError("ADMIN.SELF_SUSPEND_NOT_ALLOWED");
    }
    const parsed = updateUserStatusRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const updated = await UserService.updateStatus(req.user, req.params.userId, parsed.data.status);
    return res.json({ data: updated });
  },

  async deleteUser(req: Request<{ userId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (req.user.role !== AccessRole.ADMIN || req.user.userId === req.params.userId) return res.status(403).json({ message: 'Forbidden' });
    await UserService.deleteUser(req.user, req.params.userId);
    return res.status(204).send();
  }
};
