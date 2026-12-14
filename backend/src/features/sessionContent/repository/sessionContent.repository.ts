import { prisma } from "../../../database/client";
import { sessionContentPublicSelect } from "./sessionContent.select";
import { CreateSessionContentRequest } from "@shared/src/dto/createSessionContent/createSessionContentRequest";
import { SessionContentResponse } from "@shared/src/dto/getSessionContent/getSessionContentResponse";

export const SessionContentRepository = {
  async findBySessionIdAndContentId(sessionId: string, contentId: string): Promise<SessionContentResponse | null> {
    return prisma.sessionContent.findFirst({
      where: {
        sessionId,
        contentId
      },
      select: sessionContentPublicSelect
    })
  },

  async create(data: CreateSessionContentRequest): Promise<SessionContentResponse> {
    return prisma.$transaction(async transaction => {
      const latest = await transaction.sessionContent.aggregate({
        where: { sessionId: data.sessionId },
        _max: { order: true },
      });
      return transaction.sessionContent.create({
        data: { ...data, order: (latest._max.order ?? -1) + 1 },
        select: sessionContentPublicSelect,
      });
    });
  },

  async delete(sessionId: string, contentId: string): Promise<void> {
    await prisma.sessionContent.delete({
      where: {
        sessionId_contentId: {
          sessionId,
          contentId
        }
      }
    });
  },

  async deleteBySessionIds(sessionIds: string[]): Promise<number> {
    return prisma.sessionContent.deleteMany({
      where: {
        sessionId: { in: sessionIds }
      }
    }).then(deleteResult => deleteResult.count);
  }
};