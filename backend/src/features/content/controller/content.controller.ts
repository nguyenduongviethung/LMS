import { Request, Response } from "express";
import { ContentService } from "../service/content.service";
import { TaskResultService } from "../../taskResult/service/taskResult.service";
import { ContentFileService } from "../../contentFile/service/contentFile.service";
import { prisma } from "../../../database/client";
import { AccessRole } from "@shared/src/enums/userClass.enum";
import { createContentRequestSchema } from "@shared/src/dto/createContent/createContentRequest";
import { createContentFileRequestSchema } from "@shared/src/dto/createContentFile/createContentFileRequest";
import { updateContentRequestSchema } from "@shared/src/dto/updateContent/updateContentRequest";
import { updateTaskResultQuerySchema, updateTaskResultRequestSchema } from "@shared/src/dto/updateTaskResult/updateTaskResultRequest";
import { BadRequestError } from "@/common/errors/BadRequestError";
import { NotFoundError } from "@/common/errors/NotFoundError";
import { isClosedClassForRole } from "@/common/utils/classAccess.util";
import { UserClassRole, UserClassStatus } from "@shared/src/enums/userClass.enum";
import { UserStatus } from "@shared/src/enums/user.enum";
import {
  getEffectiveClassRole,
  hasAnyClassRole,
  isAdministrator,
} from "@/common/utils/userAuthorization.util";

async function hasContentTeacherAccess(userId: string, contentId: string) {
  const [directSessions, templateContents] = await Promise.all([
    prisma.sessionContent.findMany({
      where: { contentId, deletedAt: null, session: { deletedAt: null } },
      select: { session: { select: { classId: true } } },
    }),
    prisma.templateSessionContent.findMany({
      where: { contentId },
      select: { templateSessionId: true },
    }),
  ]);
  const templateSessions = templateContents.length
    ? await prisma.session.findMany({
      where: {
        templateSessionId: { in: templateContents.map(({ templateSessionId }) => templateSessionId) },
        deletedAt: null,
      },
      select: { classId: true },
    })
    : [];
  const classIds = [...new Set([
    ...directSessions.map(({ session }) => session.classId),
    ...templateSessions.map(({ classId }) => classId),
  ])];
  if (!classIds.length) return false;
  return Boolean(await prisma.userClass.findFirst({
    where: {
      userId,
      classId: { in: classIds },
      role: UserClassRole.TEACHER,
      status: UserClassStatus.ACTIVE,
      deletedAt: null,
      user: { status: UserStatus.ACTIVE, deletedAt: null },
    },
    select: { userClassId: true },
  }));
}

function stripPrivateTaskResultData<T extends { userClass: { user: unknown } }>(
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

export const contentController = {
  async createContent(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (!isAdministrator(req.user) &&
      !await hasAnyClassRole(req.user.userId, [UserClassRole.TEACHER])) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const parsed = createContentRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const result = await ContentService.createContent(parsed.data);
    return res.status(201).json(result);
  },

  async updateContent(req: Request, res: Response) {
    const contentId = req.params.contentId;
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (!isAdministrator(req.user) && !await hasContentTeacherAccess(req.user.userId, String(contentId))) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const parsed = updateContentRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const result = await ContentService.updateContent(String(contentId), parsed.data);
    return res.json(result);
  },

  async addContentFile(req: Request<{ contentId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const contentId = String(req.params.contentId);
    const content = await prisma.content.findFirst({
      where: { contentId, deletedAt: null },
      select: { contentId: true },
    });
    if (!content) throw new NotFoundError("CONTENT.NOT_FOUND");
    if (!isAdministrator(req.user) && !await hasContentTeacherAccess(req.user.userId, contentId)) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const parsed = createContentFileRequestSchema.omit({ contentId: true }).safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const file = await prisma.file.findUnique({
      where: { fileId: parsed.data.fileId },
      select: { fileId: true },
    });
    if (!file) throw new NotFoundError("FILE.NOT_FOUND");

    const contentFile = await ContentFileService.create({
      contentId,
      fileId: parsed.data.fileId,
      role: parsed.data.role,
    });
    return res.status(201).json(contentFile);
  },

  async deleteContentFile(req: Request<{ contentId: string; fileId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const contentId = String(req.params.contentId);
    if (!isAdministrator(req.user) && !await hasContentTeacherAccess(req.user.userId, contentId)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const contentFile = await prisma.contentFile.findUnique({
      where: { contentId_fileId: { contentId, fileId: req.params.fileId } },
      select: { fileId: true },
    });
    if (!contentFile) throw new NotFoundError("CONTENT_FILE.NOT_FOUND");
    await ContentFileService.delete(contentId, req.params.fileId);
    return res.status(204).send();
  },

  async updateTaskResult(req: Request<{ contentId: string, studentId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const { contentId, studentId } = req.params;
    const query = updateTaskResultQuerySchema.safeParse(req.query);
    if (!query.success) throw new BadRequestError(query.error.message);
    const { sessionId } = query.data;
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
    if (!sessionContent) throw new NotFoundError("SESSION_CONTENT.NOT_FOUND");

    const userClass = await prisma.userClass.findFirst({
      where: {
        userId: studentId,
        classId: session.classId,
        role: UserClassRole.STUDENT,
        status: UserClassStatus.ACTIVE,
        deletedAt: null,
        user: { deletedAt: null },
      },
      select: { userClassId: true },
    });
    if (!userClass) throw new NotFoundError("STUDENT_CLASS.NOT_FOUND");

    if (role !== AccessRole.ADMIN && role !== AccessRole.TEACHER && role !== AccessRole.TEACHER_ASSISTANT) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const parsed = updateTaskResultRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const result = await TaskResultService.updateTaskResult(sessionId, contentId, userClass.userClassId, parsed.data);
    return res.json(stripPrivateTaskResultData(result as typeof result & { userClass: { user: unknown } }, req.user.userId, role));
  }
};