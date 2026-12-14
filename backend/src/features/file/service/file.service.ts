import { FileRepository } from "../repository/file.repository";
import { File } from "@shared/src/entity";
import { FileResponse } from "@shared/src/dto/getFile/getFileResponse";
import { FileType } from "@shared/src/enums/file.enum";
import { FileStorageService } from "@/services/fileStorage.service";

export const FileService = {
  async uploadFile(file: Express.Multer.File): Promise<FileResponse> {

    const filename = Buffer.from(file.originalname, 'latin1').toString('utf8');
    const objectKey = await FileStorageService.upload(file.buffer, filename, file.mimetype);

    try {
      return await FileRepository.create({
        filename,
        filetype: FileType.FILE,
        filepath: objectKey,
        filesize: file.size,
        url: ''
      });
    } catch (error) {
      try {
        await FileStorageService.delete(objectKey);
      } catch (cleanupError) {
        console.error("Failed to remove uploaded object after database error", cleanupError);
      }
      throw error;
    }
  },

  async getById(fileId: string): Promise<File | null> {
    return FileRepository.findById(fileId);
  },

  async download(objectKey: string) {
    return FileStorageService.download(objectKey);
  },

  async createLink(data: { filename: string; url: string }): Promise<FileResponse> {
    return FileRepository.create({
      filename: data.filename,
      filetype: 'LINK',
      url: data.url,
      filepath: '',
      filesize: null
    });
  },
};
