import { contentFileRepository } from "../repository/contentFile.repository";
import { ContentFileResponse } from "@shared/src/dto/getContentFile/getContentFileResponse";
import { CreateContentFileRequest } from "@shared/src/dto/createContentFile/createContentFileRequest";
import { UpdateContentFileRequest } from "@shared/src/dto/updateContentFile/updateContentFileRequest";

export const ContentFileService = {
  async create(data: CreateContentFileRequest): Promise<ContentFileResponse> {
    return contentFileRepository.create(data);
  },

  async update(data: UpdateContentFileRequest): Promise<ContentFileResponse> {
    return contentFileRepository.update(data);
  },

  async delete(contentId: string, fileId: string): Promise<void> {
    return contentFileRepository.delete(contentId, fileId);
  },

  async deleteByContentId(contentId: string): Promise<number> {
    return contentFileRepository.deleteByContentId(contentId);
  }
}