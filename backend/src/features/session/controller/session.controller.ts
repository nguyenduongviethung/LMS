import { Request, Response } from "express";
import { SessionService } from "../service/session.service";
import { CreateSessionRequest } from "@shared/src/dto/createSession/createSessionRequest";
import { UpdateSessionRequest } from "@shared/src/dto/updateSession/updateSessionRequest";
import { ContentService } from "../../content/service/content.service";
import { AttendanceService } from "../../attendance/service/attendance.service";
import { TaskResultService } from "../../taskResult/service/taskResult.service";
import { BadRequestError } from "@/common/errors/BadRequestError";
import { NotFoundError } from "@/common/errors/NotFoundError";
import { prisma } from "../../../database/client";
import { AccessRole } from "@shared/src/enums/userClass.enum";
import { createSessionRequestSchema } from "@shared/src/dto/createSession/createSessionRequest";
import { updateSessionRequestSchema } from "@shared/src/dto/updateSession/updateSessionRequest";
import { updateAttendanceRequestSchema } from "@shared/src/dto/updateAttendance/updateAttendanceRequest";
import { isClosedClassForRole } from "@/common/utils/classAccess.util";
import { UserClassRole, UserClassStatus } from "@shared/src/enums/userClass.enum";
import { UserStatus } from "@shared/src/enums/user.enum";
import { AttendanceStatus } from "@shared/src/enums/attendance.enum";
import { z } from "zod";
import {
  getEffectiveClassRole,
  hasClassRole,
  isAdministrator,
} from "@/common/utils/userAuthorization.util";

type SessionParams = { sessionId: string };

async function ensureSessionContent(sessionId: string, contentId: string): Promise<boolean> {
  return prisma.$transaction(async transaction => {
    const session = await transaction.session.findFirst({
      where: { sessionId, deletedAt: null },
      select: { templateSessionId: true },
    });
    if (!session) return false;

    const existing = await transaction.sessionContent.findFirst({
      where: { sessionId, contentId, deletedAt: null },
      select: { contentId: true },
    });
    if (existing) return true;
    if (!session.templateSessionId) return false;

    const templateContent = await transaction.templateSessionContent.findUnique({
      where: {
        templateSessionId_contentId: {
          templateSessionId: session.templateSessionId,
          contentId,
        },
      },
      select: { contentId: true },
    });
    if (!templateContent) return false;

    const lastContent = await transaction.sessionContent.aggregate({
      where: { sessionId, deletedAt: null },
      _max: { order: true },
    });
    await transaction.sessionContent.upsert({
      where: { sessionId_contentId: { sessionId, contentId } },
      create: {
        sessionId,
        contentId,
        order: (lastContent._max.order ?? -1) + 1,
      },
      update: {
        deletedAt: null,
        order: (lastContent._max.order ?? -1) + 1,
      },
    });
    return true;
  });
}

function stripPrivateStudentData<T extends { userClass: { user: unknown } }>(
  record: T,
  userId: string,
  role: AccessRole | null,
) {
  const user = record.userClass.user as {
    userId: string;
    name: string;
    email?: string;
    phone?: string;
    password?: string;
    birthDate?: Date | null;
    studyPlace?: string;
    workPlace?: string;
    role?: string;
    status?: string;
    createdAt?: Date;
    updatedAt?: Date;
    deletedAt?: Date | null;
  };
  return {
    ...record,
    userClass: {
      ...record.userClass,
      user: {
        userId: user.userId,
        name: user.name,
        ...((role === AccessRole.ADMIN || user.userId === userId) && user.email !== undefined ? { email: user.email } : {}),
        ...((role === AccessRole.ADMIN || user.userId === userId) && user.phone !== undefined ? { phone: user.phone } : {}),
        ...(user.birthDate !== undefined ? { birthDate: user.birthDate } : {}),
        ...(user.studyPlace !== undefined ? { studyPlace: user.studyPlace } : {}),
        ...(user.workPlace !== undefined ? { workPlace: user.workPlace } : {}),
        ...(user.role !== undefined ? { role: user.role } : {}),
        ...(user.status !== undefined ? { status: user.status } : {}),
        ...(user.createdAt !== undefined ? { createdAt: user.createdAt } : {}),
        ...(user.updatedAt !== undefined ? { updatedAt: user.updatedAt } : {}),
        ...(user.deletedAt !== undefined ? { deletedAt: user.deletedAt } : {}),
      },
    },
  };
}

export const sessionController = {
  async getSessions(req: Request<SessionParams>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });

    const session = await prisma.session.findFirst({
      where: { sessionId: req.params.sessionId, deletedAt: null },
      select: { classId: true },
    });
    if (!session) throw new NotFoundError("SESSION.NOT_FOUND");
    const role = await getEffectiveClassRole(req.user, session.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (await isClosedClassForRole(session.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }
    return res.json(await SessionService.getById(req.params.sessionId));
  },

  async createSession(req: Request<{}, {}, CreateSessionRequest>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const parsed = createSessionRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    if (!isAdministrator(req.user) &&
      !await hasClassRole(req.user.userId, parsed.data.classId, UserClassRole.TEACHER)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const created = await SessionService.createSession(parsed.data);
    return res.status(201).json(created);
  },

  async updateSession(req: Request<{ sessionId: string }, {}, UpdateSessionRequest>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const parsed = updateSessionRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    if (!isAdministrator(req.user)) {
      const session = await prisma.session.findFirst({
        where: { sessionId: req.params.sessionId, deletedAt: null },
        select: { classId: true },
      });
      if (!session) throw new NotFoundError("SESSION.NOT_FOUND");
      if (!await hasClassRole(req.user.userId, session.classId, UserClassRole.TEACHER)
        || !await hasClassRole(req.user.userId, parsed.data.classId, UserClassRole.TEACHER)) {
        return res.status(403).json({ message: "Forbidden" });
      }
    }
    const updated = await SessionService.updateSession(req.params.sessionId, parsed.data);
    return res.json(updated);
  },

  async deleteSession(req: Request<{ sessionId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (!isAdministrator(req.user)) {
      const session = await prisma.session.findFirst({
        where: { sessionId: req.params.sessionId, deletedAt: null },
        select: { classId: true },
      });
      if (!session) throw new NotFoundError("SESSION.NOT_FOUND");
      if (!await hasClassRole(req.user.userId, session.classId, UserClassRole.TEACHER)) {
        return res.status(403).json({ message: "Forbidden" });
      }
    }
    await SessionService.deleteSession(req.params.sessionId);
    return res.status(204).send();
  },

  async getContents(req: Request<{ sessionId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const session = await prisma.session.findFirst({
      where: { sessionId: req.params.sessionId, deletedAt: null },
      select: { classId: true },
    });
    if (!session) throw new NotFoundError("SESSION.NOT_FOUND");
    const role = await getEffectiveClassRole(req.user, session.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (await isClosedClassForRole(session.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }
    return res.json(await ContentService.getBySessionId(req.params.sessionId));
  },

  async ensureAttendance(req: Request<{ sessionId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const session = await prisma.session.findFirst({
      where: { sessionId: req.params.sessionId, deletedAt: null },
      select: { classId: true },
    });
    if (!session) throw new NotFoundError("SESSION.NOT_FOUND");
    const role = await getEffectiveClassRole(req.user, session.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (await isClosedClassForRole(session.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }
    if (role !== AccessRole.ADMIN && role !== AccessRole.TEACHER && role !== AccessRole.TEACHER_ASSISTANT) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const studentMemberships = await prisma.userClass.findMany({
      where: {
        classId: session.classId,
        role: UserClassRole.STUDENT,
        status: UserClassStatus.ACTIVE,
        deletedAt: null,
        user: { status: UserStatus.ACTIVE, deletedAt: null },
      },
      select: { userClassId: true },
    });
    const userClassIds = studentMemberships.map(({ userClassId }) => userClassId);
    const attendance = await AttendanceService.ensureAttendance(req.params.sessionId, userClassIds);
    return res.json(attendance.map(record => stripPrivateStudentData(record, req.user!.userId, role)));
  },

  async bulkAttendanceAction(req: Request<{ sessionId: string }, {}, { action: "PRESENT" | "DELETE" }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const parsed = z.object({ action: z.enum(["PRESENT", "DELETE"]) }).safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const session = await prisma.session.findFirst({
      where: { sessionId: req.params.sessionId, deletedAt: null },
      select: { classId: true },
    });
    if (!session) throw new NotFoundError("SESSION.NOT_FOUND");
    const role = await getEffectiveClassRole(req.user, session.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (await isClosedClassForRole(session.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }
    if (role !== AccessRole.ADMIN && role !== AccessRole.TEACHER && role !== AccessRole.TEACHER_ASSISTANT) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const userClasses = await prisma.userClass.findMany({
      where: {
        classId: session.classId,
        role: UserClassRole.STUDENT,
        status: UserClassStatus.ACTIVE,
        deletedAt: null,
        user: { status: UserStatus.ACTIVE, deletedAt: null },
      },
      select: { userClassId: true },
    });
    const userClassIds = userClasses.map(({ userClassId }) => userClassId);
    if (parsed.data.action === "DELETE") {
      const result = await prisma.attendance.updateMany({
        where: { sessionId: req.params.sessionId, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      return res.json({ affected: result.count });
    }

    const affected = await prisma.$transaction(async transaction => {
      await Promise.all(userClassIds.map(userClassId =>
        transaction.attendance.upsert({
          where: { userClassId_sessionId: { userClassId, sessionId: req.params.sessionId } },
          create: {
            userClassId,
            sessionId: req.params.sessionId,
            status: AttendanceStatus.PRESENT,
            note: "",
          },
          update: { status: AttendanceStatus.PRESENT, deletedAt: null },
        }),
      ));
      const result = await transaction.attendance.updateMany({
        where: {
          sessionId: req.params.sessionId,
          userClassId: { in: userClassIds },
          deletedAt: null,
        },
        data: { status: AttendanceStatus.PRESENT },
      });
      return result.count;
    });
    return res.json({ affected });
  },

  async getAttendance(req: Request<{ sessionId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const session = await prisma.session.findFirst({
      where: { sessionId: req.params.sessionId, deletedAt: null },
      select: { classId: true },
    });
    if (!session) throw new NotFoundError("SESSION.NOT_FOUND");
    const role = await getEffectiveClassRole(req.user, session.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (await isClosedClassForRole(session.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }
    let attendances = await AttendanceService.getSessionAttendance(req.params.sessionId, true);
    if (role === AccessRole.STUDENT) {
      attendances = attendances.filter(record => record.userClass.user.userId === req.user!.userId);
    }
    return res.json(attendances.map(record => stripPrivateStudentData(record, req.user!.userId, role)));
  },

  async updateAttendance(req: Request<{ sessionId: string, userClassId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const session = await prisma.session.findFirst({
      where: { sessionId: req.params.sessionId, deletedAt: null },
      select: { classId: true },
    });
    if (!session) throw new NotFoundError("SESSION.NOT_FOUND");
    const role = await getEffectiveClassRole(req.user, session.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (await isClosedClassForRole(session.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }
    if (role !== AccessRole.ADMIN && role !== AccessRole.TEACHER && role !== AccessRole.TEACHER_ASSISTANT) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const userClass = await prisma.userClass.findFirst({
      where: {
        userClassId: req.params.userClassId,
        classId: session.classId,
        role: UserClassRole.STUDENT,
        status: UserClassStatus.ACTIVE,
        deletedAt: null,
        user: { status: UserStatus.ACTIVE, deletedAt: null },
      },
      select: { userClassId: true },
    });
    if (!userClass) return res.status(403).json({ message: "Forbidden" });
    const parsed = updateAttendanceRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const result = await AttendanceService.updateAttendance(req.params.sessionId, req.params.userClassId, parsed.data);
    return res.json(stripPrivateStudentData(result, req.user.userId, role));
  },

  async deleteAttendance(req: Request<{ sessionId: string, userClassId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const session = await prisma.session.findFirst({
      where: { sessionId: req.params.sessionId, deletedAt: null },
      select: { classId: true },
    });
    if (!session) throw new NotFoundError("SESSION.NOT_FOUND");
    const role = await getEffectiveClassRole(req.user, session.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (await isClosedClassForRole(session.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }
    if (role !== AccessRole.ADMIN && role !== AccessRole.TEACHER && role !== AccessRole.TEACHER_ASSISTANT) {
      return res.status(403).json({ message: "Forbidden" });
    }
    await AttendanceService.deleteAttendance(req.params.sessionId, req.params.userClassId);
    return res.status(204).send();
  },

  async ensureTaskResult(req: Request<{ sessionId: string, contentId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const session = await prisma.session.findFirst({
      where: { sessionId: req.params.sessionId, deletedAt: null },
      select: { classId: true },
    });
    if (!session) throw new NotFoundError("SESSION.NOT_FOUND");
    const role = await getEffectiveClassRole(req.user, session.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (await isClosedClassForRole(session.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }
    if (role !== AccessRole.ADMIN && role !== AccessRole.TEACHER && role !== AccessRole.TEACHER_ASSISTANT) {
      return res.status(403).json({ message: "Forbidden" });
    }
    if (!await ensureSessionContent(req.params.sessionId, req.params.contentId)) {
      return res.status(404).json({ message: "Session content not found" });
    }
    const studentMemberships = await prisma.userClass.findMany({
      where: {
        classId: session.classId,
        role: UserClassRole.STUDENT,
        status: UserClassStatus.ACTIVE,
        deletedAt: null,
        user: { status: UserStatus.ACTIVE, deletedAt: null },
      },
      select: { userClassId: true },
    });
    const userClassIds = studentMemberships.map(({ userClassId }) => userClassId);
    const taskResults = await TaskResultService.ensureTaskResult(req.params.sessionId, req.params.contentId, userClassIds);
    return res.json(taskResults.map(record => stripPrivateStudentData(record as typeof record & { userClass: { user: unknown } }, req.user!.userId, role)));
  },

  async getTaskResult(req: Request<{ sessionId: string; contentId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const { sessionId, contentId } = req.params;
    const session = await prisma.session.findFirst({
      where: { sessionId, deletedAt: null },
      select: { classId: true },
    });
    if (!session) throw new NotFoundError("SESSION.NOT_FOUND");
    const role = await getEffectiveClassRole(req.user, session.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (await isClosedClassForRole(session.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }
    const sessionContent = await prisma.sessionContent.findFirst({
      where: { sessionId, contentId, deletedAt: null },
      select: { sessionId: true },
    });
    if (!sessionContent) {
      const inheritedContent = await prisma.session.findFirst({
        where: {
          sessionId,
          deletedAt: null,
          templateSession: { templateSessionContents: { some: { contentId } } },
        },
        select: { sessionId: true },
      });
      if (!inheritedContent) throw new NotFoundError("SESSION_CONTENT.NOT_FOUND");
      return res.json([]);
    }
    let taskResults = await TaskResultService.getSessionContentTaskResult(
      sessionId,
      contentId,
      true,
    );
    if (role === AccessRole.STUDENT) {
      taskResults = taskResults.filter(record => (record as typeof record & { userClass: { user: { userId: string } } }).userClass.user.userId === req.user!.userId);
    }
    return res.json(taskResults.map(record => stripPrivateStudentData(record as typeof record & { userClass: { user: unknown } }, req.user!.userId, role)));
  },

  async deleteTaskResult(req: Request<{ sessionId: string, contentId: string, userClassId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const session = await prisma.session.findFirst({
      where: { sessionId: req.params.sessionId, deletedAt: null },
      select: { classId: true },
    });
    if (!session) throw new NotFoundError("SESSION.NOT_FOUND");
    const role = await getEffectiveClassRole(req.user, session.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (await isClosedClassForRole(session.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }
    if (role !== AccessRole.ADMIN && role !== AccessRole.TEACHER && role !== AccessRole.TEACHER_ASSISTANT) {
      return res.status(403).json({ message: "Forbidden" });
    }
    await TaskResultService.deleteTaskResult(req.params.sessionId, req.params.contentId, req.params.userClassId);
    return res.status(204).send();
  },

  async deleteTaskResults(req: Request<{ sessionId: string, contentId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const session = await prisma.session.findFirst({
      where: { sessionId: req.params.sessionId, deletedAt: null },
      select: { classId: true },
    });
    if (!session) throw new NotFoundError("SESSION.NOT_FOUND");
    const role = await getEffectiveClassRole(req.user, session.classId);
    if (!role) return res.status(403).json({ message: "Forbidden" });
    if (await isClosedClassForRole(session.classId, role)) {
      return res.status(403).json({ error: "CLASS.CLOSED_FOR_ROLE" });
    }
    if (role !== AccessRole.ADMIN && role !== AccessRole.TEACHER && role !== AccessRole.TEACHER_ASSISTANT) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const affected = await TaskResultService.deleteTaskResultsByContent(req.params.sessionId, req.params.contentId);
    return res.json({ affected });
  }
};
