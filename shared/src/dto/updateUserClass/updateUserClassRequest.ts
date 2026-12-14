import { z } from "zod";
import { UpdateUserClassSchema } from "../../schema/userClass.schema";

export const updateUserClassRequestSchema = UpdateUserClassSchema.extend({
  enrolledAt: z.coerce.date().optional(),
  deletedAt: z.coerce.date().nullable().optional(),
});
export type UpdateUserClassRequest = typeof updateUserClassRequestSchema._output;
