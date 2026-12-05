import { contentFileRepository } from "../repository/contentFile.repository";
import { ContentFilePublicDTO, CreateContentFileDTO, UpdateContentFileDTO } from "@shared/src/types/contentFile.types";

export const ContentFileService = {
    async create(data: CreateContentFileDTO): Promise<ContentFilePublicDTO> {
        return contentFileRepository.create(data);
    },

    async update(data: UpdateContentFileDTO): Promise<ContentFilePublicDTO> {
        return contentFileRepository.update(data);
    },

    async delete(contentId: number, fileId: number): Promise<void> {
        return contentFileRepository.delete(contentId, fileId);
    },

    async deleteByContentId(contentId: number): Promise<number> {
        return contentFileRepository.deleteByContentId(contentId);
    }
}