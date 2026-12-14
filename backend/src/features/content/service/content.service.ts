import { ContentRepository } from "../repository/content.repository";
import { ContentFileService } from "../../contentFile/service/contentFile.service";
import { CreateContentRequest } from "@shared/src/dto/createContent/createContentRequest";
import { UpdateContentRequest } from "@shared/src/dto/updateContent/updateContentRequest";
import { ContentResponse } from "@shared/src/dto/getContent/getContentResponse";

export const ContentService = {
  async getBySessionId(sessionId: string): Promise<ContentResponse[]> {
    return ContentRepository.findBySessionId(sessionId);
  },

  async getByFileId(fileId: string): Promise<ContentResponse[]> {
    return ContentRepository.findByFileId(fileId);
  },

  async createContent(data: CreateContentRequest): Promise<ContentResponse> {
    const content = await ContentRepository.createContent(data);
    await ContentFileService.deleteByContentId(content.contentId);
    for (const contentFile of data.contentFiles) {
      await ContentFileService.create({
        contentId: content.contentId,
        fileId: contentFile.file.fileId,
        role: contentFile.role
      });
    }
    return content;
  },

  async updateContent(contentId: string, data: UpdateContentRequest): Promise<ContentResponse> {
    await ContentFileService.deleteByContentId(contentId);
    for (const contentFile of data.contentFiles) {
      await ContentFileService.create({
        contentId,
        fileId: contentFile.file.fileId,
        role: contentFile.role
      });
    }
    return ContentRepository.updateContent(contentId, data);
  },
};