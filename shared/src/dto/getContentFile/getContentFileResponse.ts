import type { ContentFile } from "../../entity";
import type { FileResponse } from "../getFile/getFileResponse";

export interface ContentFileResponse {
  contentId: string; file: FileResponse; role: ContentFile["role"];
}

export class GetContentFileResponse implements ContentFileResponse {
  contentId!: string; file!: FileResponse; role!: ContentFile["role"];

  static from(entity: ContentFile & { file: FileResponse }): GetContentFileResponse {
    return {
      contentId: entity.contentId,
      role: entity.role,
      file: {
        fileId: entity.file.fileId, filename: entity.file.filename, filetype: entity.file.filetype,
        filesize: entity.file.filesize, url: entity.file.url, uploadedAt: entity.file.uploadedAt,
      },
    };
  }
}
