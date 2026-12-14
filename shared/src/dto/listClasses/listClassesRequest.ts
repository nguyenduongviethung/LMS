import { z } from "zod";
import { ClassStatus } from "../../enums/class.enum";

export const listClassesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(200).default(""),
  status: z.enum(ClassStatus).optional(),
  teacherId: z.uuid().optional(),
  assistantId: z.uuid().optional(),
});

export type ListClassesQuery = z.infer<typeof listClassesQuerySchema>;

export const bulkClassActionSchema = z.object({
  classIds: z.array(z.uuid()).min(1).max(100),
});

export const bulkClassStatusSchema = bulkClassActionSchema.extend({
  status: z.enum(ClassStatus),
});
