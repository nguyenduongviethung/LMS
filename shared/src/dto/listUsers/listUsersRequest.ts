import { z } from "zod";
import { UserRole, UserStatus } from "../../enums/user.enum";

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(200).default(""),
  status: z.enum(UserStatus).default(UserStatus.ACTIVE),
  role: z.enum(UserRole).optional(),
  organization: z.string().trim().max(200).default(""),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

export const bulkUserActionSchema = z.object({
  userIds: z.array(z.string().uuid()).min(1).max(100),
});

export const bulkUserStatusSchema = bulkUserActionSchema.extend({
  status: z.enum(UserStatus),
});
