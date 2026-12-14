import { z } from "zod";
import { UserStatus } from "../../enums/user.enum";

export const updateUserStatusRequestSchema = z.object({
  status: z.enum([UserStatus.ACTIVE, UserStatus.SUSPENDED]),
});

export type UpdateUserStatusRequest = z.infer<typeof updateUserStatusRequestSchema>;
