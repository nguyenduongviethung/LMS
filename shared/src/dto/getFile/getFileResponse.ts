import type { File } from "../../entity";

export interface FileResponse {
  fileId: string; filename: string; filetype: File["filetype"]; filesize: number | null; url: string; uploadedAt: Date;
}

export class GetFileResponse implements FileResponse {
  fileId!: string; filename!: string; filetype!: File["filetype"]; filesize!: number | null; url!: string; uploadedAt!: Date;

  static from(entity: File): GetFileResponse {
    return {
      fileId: entity.fileId, filename: entity.filename, filetype: entity.filetype,
      filesize: entity.filesize, url: entity.url, uploadedAt: entity.uploadedAt,
    };
  }
}
