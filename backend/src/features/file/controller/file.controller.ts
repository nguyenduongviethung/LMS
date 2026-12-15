import { Request, Response } from "express";
import { FileService } from "../service/file.service";
import { BadRequestError } from "../../../common/errors/BadRequestError";
import { NotFoundError } from "../../../common/errors/NotFoundError";
import { pipeline } from "node:stream/promises";
import { uploadFileRequestSchema } from "@shared/src/dto/uploadFile/uploadFileRequest";
import { createLinkRequestSchema } from "@shared/src/dto/createLink/createLinkRequest";
import { prisma } from "@/database/client";
import { ClassStatus } from "@shared/src/enums/class.enum";
import { UserClassRole, UserClassStatus } from "@shared/src/enums/userClass.enum";
import { hasAnyClassRole, isAdministrator } from "@/common/utils/userAuthorization.util";

export const fileController = {
  async uploadFile(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (!isAdministrator(req.user) &&
      !await hasAnyClassRole(req.user.userId, [UserClassRole.TEACHER])) {
      return res.status(403).json({ message: "Forbidden" });
    }
    if (!req.file) {
      throw new BadRequestError("FILE.FILE_REQUIRED");
    }
    const parsed = uploadFileRequestSchema.safeParse(req.file);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const result = await FileService.uploadFile(req.file);
    res.status(201).json(result);
  },

  async downloadFile(req: Request<{ fileId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const fileId = req.params.fileId;
    const file = await FileService.getById(fileId);

    if (!file) {
      throw new NotFoundError("FILE.NOT_FOUND");
    }
    if (!isAdministrator(req.user)) {
      const contentLinks = await prisma.contentFile.findMany({
        where: { fileId },
        select: { contentId: true },
      });
      const contentIds = contentLinks.map(({ contentId }) => contentId);
      if (contentIds.length > 0) {
        const [sessionContents, templateContents] = await Promise.all([
          prisma.sessionContent.findMany({
            where: { contentId: { in: contentIds }, deletedAt: null, session: { deletedAt: null } },
            select: { session: { select: { classId: true } } },
          }),
          prisma.templateSessionContent.findMany({
            where: { contentId: { in: contentIds } },
            select: { templateSessionId: true },
          }),
        ]);
        const templateSessions = templateContents.length > 0
          ? await prisma.session.findMany({
            where: {
              templateSessionId: { in: templateContents.map(({ templateSessionId }) => templateSessionId) },
              deletedAt: null,
            },
            select: { classId: true },
          })
          : [];
        const classIds = [...new Set([
          ...sessionContents.map(({ session }) => session.classId),
          ...templateSessions.map(({ classId }) => classId),
        ])];
        const accessibleClass = classIds.length
          ? await prisma.userClass.findFirst({
            where: {
              userId: req.user.userId,
              classId: { in: classIds },
              deletedAt: null,
              status: UserClassStatus.ACTIVE,
              class: { deletedAt: null },
              OR: [
                { role: UserClassRole.TEACHER },
                { role: { in: [UserClassRole.TEACHER_ASSISTANT, UserClassRole.STUDENT] }, class: { status: ClassStatus.OPEN } },
              ],
            },
            select: { userClassId: true },
          })
          : null;
        if (!accessibleClass) return res.status(403).json({ error: "FILE.FORBIDDEN_DOWNLOAD" });
      }
    }

    const fileStream = await FileService.download(file.filepath);
    res.attachment(file.filename);
    await pipeline(fileStream, res);
  },

  async createLink(req: Request, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    if (!isAdministrator(req.user) &&
      !await hasAnyClassRole(req.user.userId, [UserClassRole.TEACHER])) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const parsed = createLinkRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);

    const result = await FileService.createLink(
      parsed.data
    );

    res.status(201).json(result);
  }
};