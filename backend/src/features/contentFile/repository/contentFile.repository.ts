import { prisma } from "../../../database/client";
import { contentFilePublicSelect } from "./contentFile.select";
import { ContentFileResponse } from "@shared/src/dto/getContentFile/getContentFileResponse";
import { CreateContentFileRequest } from "@shared/src/dto/createContentFile/createContentFileRequest";
import { UpdateContentFileRequest } from "@shared/src/dto/updateContentFile/updateContentFileRequest";

export const contentFileRepository = {
  async create(data: CreateContentFileRequest): Promise<ContentFileResponse> {
    return prisma.contentFile.create({
      data,
      select: contentFilePublicSelect
    });
  },

  async update(data: UpdateContentFileRequest): Promise<ContentFileResponse> {
    return prisma.contentFile.update({
      where: {
        contentId_fileId: {
          contentId: data.contentId,
          fileId: data.fileId
        }
      },
      data,
      select: contentFilePublicSelect
    });
  },

  async delete(contentId: string, fileId: string): Promise<void> {
    await prisma.contentFile.delete({
      where: {
        contentId_fileId: {
          contentId,
          fileId
        }
      }
    });
  },

  async deleteByContentId(contentId: string): Promise<number> {
    return prisma.contentFile.deleteMany({
      where: { contentId }
    }).then(deleteResult => deleteResult.count);
  }
};