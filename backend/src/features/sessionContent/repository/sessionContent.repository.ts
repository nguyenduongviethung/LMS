import { prisma } from "../../../database/client";
import { sessionContentPublicSelect } from "./sessionContent.select";
import { CreateSessionContentRequest } from "@shared/src/dto/createSessionContent/createSessionContentRequest";
import { SessionContentResponse } from "@shared/src/dto/getSessionContent/getSessionContentResponse";

export const SessionContentRepository = {
  async findBySessionIdAndContentId(sessionId: string, contentId: string): Promise<SessionContentResponse | null> {
    return prisma.sessionContent.findFirst({
      where: {
        sessionId,
        contentId,
        deletedAt: null,
      },
      select: sessionContentPublicSelect
    })
  },

  async create(data: CreateSessionContentRequest): Promise<SessionContentResponse> {
    return prisma.$transaction(async transaction => {
      const latest = await transaction.sessionContent.aggregate({
        where: { sessionId: data.sessionId, deletedAt: null },
        _max: { order: true },
      });
      const order = (latest._max.order ?? -1) + 1;
      const existing = await transaction.sessionContent.findUnique({
        where: {
          sessionId_contentId: {
            sessionId: data.sessionId,
            contentId: data.contentId,
          },
        },
        select: { deletedAt: true },
      });
      if (existing?.deletedAt) {
        return transaction.sessionContent.update({
          where: {
            sessionId_contentId: {
              sessionId: data.sessionId,
              contentId: data.contentId,
            },
          },
          data: { deletedAt: null, order },
          select: sessionContentPublicSelect,
        });
      }
      return transaction.sessionContent.create({
        data: { ...data, order },
        select: sessionContentPublicSelect,
      });
    });
  },

  async delete(sessionId: string, contentId: string): Promise<void> {
    await prisma.sessionContent.updateMany({
      where: {
        sessionId,
        contentId,
        deletedAt: null,
      },
      data: { deletedAt: new Date() },
    });
  },

  async deleteBySessionIds(sessionIds: string[]): Promise<number> {
    return prisma.sessionContent.updateMany({
      where: {
        sessionId: { in: sessionIds },
        deletedAt: null,
      },
      data: { deletedAt: new Date() },
    }).then(deleteResult => deleteResult.count);
  }
};