import { prisma } from "../../../database/client";
import { fileDetailSelect, filePublicSelect } from "./file.select";
import { File } from "@shared/src/entity";
import { FileResponse } from "@shared/src/dto/getFile/getFileResponse";

export const FileRepository = {
  async findById(fileId: string): Promise<File | null> {
    return prisma.file.findUnique({
      where: { fileId },
      select: fileDetailSelect
    });
  },

  async create(data: Pick<File, "filename" | "filetype" | "filepath" | "url" | "filesize">): Promise<FileResponse> {
    return prisma.file.create({
      data,
      select: filePublicSelect,
    });
  },
};