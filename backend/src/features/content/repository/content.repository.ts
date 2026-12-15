import { prisma } from "../../../database/client";
import { contentPublicSelect } from "./content.select";
import { CreateContentRequest } from "@shared/src/dto/createContent/createContentRequest";
import { ContentResponse } from "@shared/src/dto/getContent/getContentResponse";
import { UpdateContentRequest } from "@shared/src/dto/updateContent/updateContentRequest";
import { NotFoundError } from "@/common/errors/NotFoundError";

export const ContentRepository = {
  async findByIds(contentIds: string[]): Promise<ContentResponse[]> {
    return prisma.content.findMany({
      where: { contentId: { in: contentIds } },
      select: contentPublicSelect
    })
  },

  async findBySessionId(sessionId: string): Promise<ContentResponse[]> {
    // 1. Lấy session + templateSessionId
    const session = await prisma.session.findUnique({
      where: { sessionId },
      select: { templateSessionId: true },
    });

    if (!session) {
      throw new NotFoundError("SESSION.NOT_FOUND");
    }

    const directSessionContents = await prisma.sessionContent.findMany({
      where: { sessionId, deletedAt: null },
      orderBy: [{ order: "asc" }, { contentId: "asc" }],
      select: { contentId: true, order: true, content: { select: contentPublicSelect } },
    });
    const directContents = directSessionContents.map(({ content, order }) => ({
      ...content,
      sessionOrder: order,
    }));
    if (!session.templateSessionId) return directContents;

    const templateContents = await prisma.content.findMany({
      where: {
        deletedAt: null,
        templateSessionContents: {
          some: { templateSessionId: session.templateSessionId },
        },
        contentId: { notIn: directContents.map(({ contentId }) => contentId) },
      },
      select: contentPublicSelect,
      orderBy: [{ name: "asc" }, { contentId: "asc" }],
    });
    return [...directContents, ...templateContents.map(content => ({ ...content, sessionOrder: null }))];
  },

  async findByFileId(fileId: string): Promise<ContentResponse[]> {
    return prisma.content.findMany({
      where: {
        contentFiles: {
          some: {
            fileId,
          },
        },
      },
      select: contentPublicSelect,
    });
  },

  async createContent(data: CreateContentRequest): Promise<ContentResponse> {
    const { contentFiles, deadline, ...contentData } = data;
    const content = await prisma.content.create({
      data: contentData,
      select: contentPublicSelect
    });
    return content;
  },

  async updateContent(contentId: string, data: UpdateContentRequest): Promise<ContentResponse> {
    const { contentFiles, ...contentData } = data;
    return prisma.content.update({
      where: { contentId },
      data: contentData,
      select: contentPublicSelect
    });

  },

  async deleteByIds(contentIds: string[]): Promise<number> {
    return prisma.content.deleteMany({
      where: {
        contentId: { in: contentIds }
      }
    }).then(res => res.count);
  },

  async findUnattachedContents(cutoffDate: Date): Promise<ContentResponse[]> {
    return prisma.content.findMany({
      where: {
        sessionContents: {
          none: {},
        },
        createdAt: {
          lt: cutoffDate,
        },
      },
      select: contentPublicSelect
    });
  },

  async deleteUnattachedContents(cutoffDate: Date): Promise<number> {
    return prisma.content.deleteMany({
      where: {
        sessionContents: {
          none: {},
        },
        createdAt: {
          lt: cutoffDate,
        },
      }
    }).then(deleteResult => deleteResult.count);
  }
};
