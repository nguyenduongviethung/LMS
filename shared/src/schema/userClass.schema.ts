import { z } from "zod";
import { UserClassRole, UserClassStatus } from "../enums/userClass.enum";

export const CreateUserClassSchema = z.object({
  userId: z.uuid(),
  classId: z.uuid(),
  role: z.enum(UserClassRole),
  status: z.enum(UserClassStatus).optional(),
  enrolledAt: z.date().optional(),
});

export const UpdateUserClassSchema = z.object({
  role: z.enum(UserClassRole).optional(),
  status: z.enum(UserClassStatus).optional(),
  enrolledAt: z.date().optional(),
  deletedAt: z.date().nullable().optional()
});