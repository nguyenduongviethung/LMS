import { Request, Response } from "express";
import { z } from "zod";
import { SessionContentService } from "../service/sessionContent.service";
import { CreateSessionContentRequest } from "@shared/src/dto/createSessionContent/createSessionContentRequest";
import { prisma } from "../../../database/client";
import { createSessionContentRequestSchema } from "@shared/src/dto/createSessionContent/createSessionContentRequest";
import { BadRequestError } from "@/common/errors/BadRequestError";
import { UserClassRole } from "@shared/src/enums/userClass.enum";
import { hasClassRole, isAdministrator } from "@/common/utils/userAuthorization.util";

export const sessionContentController = {
  async createSessionContent(req: Request<{}, {}, CreateSessionContentRequest>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const parsed = createSessionContentRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const session = await prisma.session.findFirst({
      where: { sessionId: parsed.data.sessionId, deletedAt: null },
      select: { classId: true },
    });
    if (!session) return res.status(403).json({ message: "Forbidden" });
    if (!isAdministrator(req.user) &&
      !await hasClassRole(req.user.userId, session.classId, UserClassRole.TEACHER)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const created = await SessionContentService.create(parsed.data);
    return res.status(201).json({ data: created });
  },

  async deleteSessionContent(req: Request<{ sessionId: string, contentId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const session = await prisma.session.findFirst({
      where: { sessionId: req.params.sessionId, deletedAt: null },
      select: { classId: true },
    });
    if (!session) return res.status(403).json({ message: "Forbidden" });
    if (!isAdministrator(req.user) &&
      !await hasClassRole(req.user.userId, session.classId, UserClassRole.TEACHER)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    await SessionContentService.delete(req.params.sessionId, req.params.contentId);
    return res.status(204).send();
  },

  async reorderSessionContents(req: Request<{ sessionId: string }>, res: Response) {
    if (!req.user) return res.status(401).json({ message: "Unauthorized" });
    const parsed = z.object({
      contentIds: z.array(z.string().uuid()).min(1).max(200),
    }).safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    if (new Set(parsed.data.contentIds).size !== parsed.data.contentIds.length) {
      throw new BadRequestError("SESSION_CONTENT.DUPLICATE_CONTENT_IDS");
    }

    const session = await prisma.session.findFirst({
      where: { sessionId: req.params.sessionId, deletedAt: null },
      select: { classId: true },
    });
    if (!session) return res.status(404).json({ message: "Session not found" });
    if (!isAdministrator(req.user) &&
      !await hasClassRole(req.user.userId, session.classId, UserClassRole.TEACHER)) {
      return res.status(403).json({ message: "Forbidden" });
    }

    await prisma.$transaction(async transaction => {
      const current = await transaction.sessionContent.findMany({
        where: { sessionId: req.params.sessionId, deletedAt: null },
        select: { contentId: true },
      });
      if (current.length !== parsed.data.contentIds.length
        || current.some(({ contentId }) => !parsed.data.contentIds.includes(contentId))) {
        throw new BadRequestError("SESSION_CONTENT.CONTENT_SET_MISMATCH");
      }

      await Promise.all(parsed.data.contentIds.map((contentId, order) =>
        transaction.sessionContent.update({
          where: {
            sessionId_contentId: {
              sessionId: req.params.sessionId,
              contentId,
            },
          },
          data: { order },
        }),
      ));
    });
    return res.json({ updated: parsed.data.contentIds.length });
  }
};