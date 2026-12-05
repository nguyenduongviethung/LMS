import { FileRepository } from "../repository/file.repository";
import { UserIdentity } from "@shared/src/types/user.types";
import { FileDetailDTO, FilePublicDTO } from "@shared/src/types/file.types";
import { FileType } from "@shared/src/enums/file.enum";
import { FilePolicy } from "@/policies/file.policy";
import { ForbiddenError } from "@/common/errors/ForbiddenError";
import { FileStorageService } from "@/services/fileStorage.service";

export const FileService = {
    async uploadFile(currentUser: UserIdentity, file: Express.Multer.File): Promise<FilePublicDTO> {
        if (!await FilePolicy.create(currentUser)) {
            throw new ForbiddenError("FILE.FORBIDDEN_CREATE");
        }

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
    
    async getById(currentUser: UserIdentity, fileId: number): Promise<FileDetailDTO | null> {
        return FileRepository.findById(fileId);
    },

    async download(objectKey: string) {
        return FileStorageService.download(objectKey);
    },

    async createLink(currentUser: UserIdentity, data: { filename: string; url: string }): Promise<FilePublicDTO> {
        if (!await FilePolicy.create(currentUser)) {
            throw new ForbiddenError("FILE.FORBIDDEN_CREATE");
        }
        return FileRepository.create({
            filename: data.filename,
            filetype: 'LINK',
            url: data.url,
            filepath: '',
            filesize: null
        });
    },
};
