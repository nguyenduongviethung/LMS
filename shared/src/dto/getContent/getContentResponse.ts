import type { Content } from "../../entity";
import type { FileResponse } from "../getFile/getFileResponse";
import type { ContentFileRole } from "../../enums/contentFile.enum";

export interface ContentResponse {
  contentId: string; name: string; description: string; deadline: Date | null; requiredScore: number | null;
  type: Content["type"]; createdAt: Date; updatedAt: Date; deletedAt: Date | null;
  sessionOrder?: number | null;
  contentFiles: { file: FileResponse; role: ContentFileRole }[];
}

export class GetContentResponse implements ContentResponse {
  contentId!: string; name!: string; description!: string; deadline!: Date | null; requiredScore!: number | null;
  type!: Content["type"]; createdAt!: Date; updatedAt!: Date; deletedAt!: Date | null;
  sessionOrder?: number | null;
  contentFiles!: ContentResponse["contentFiles"];

  static from(entity: Omit<Content, "contentFiles"> & { contentFiles?: { file: FileResponse; role: ContentFileRole }[] }): GetContentResponse {
    return {
      contentId: entity.contentId, name: entity.name, description: entity.description, deadline: entity.deadline,
      requiredScore: entity.requiredScore, type: entity.type, createdAt: entity.createdAt, updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt,
      contentFiles: (entity.contentFiles ?? []).map(({ file, role }) => ({
        role,
        file: { fileId: file.fileId, filename: file.filename, filetype: file.filetype, filesize: file.filesize, url: file.url, uploadedAt: file.uploadedAt },
      })),
    };
  }
}
