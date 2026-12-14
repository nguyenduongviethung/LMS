import { z } from "zod";

export const uploadFileRequestSchema = z.object({
  originalname: z.string().min(1),
  mimetype: z.string().min(1),
  size: z.number().int().nonnegative(),
});
export type UploadFileRequest = z.infer<typeof uploadFileRequestSchema>;
