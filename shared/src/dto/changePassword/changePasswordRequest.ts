import { z } from "zod";

export const changePasswordRequestSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>;
