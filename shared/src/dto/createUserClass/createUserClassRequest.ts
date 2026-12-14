import { z } from "zod";
import { CreateUserClassSchema } from "../../schema/userClass.schema";

export const createUserClassRequestSchema = CreateUserClassSchema.extend({
  enrolledAt: z.coerce.date().optional(),
});
export type CreateUserClassRequest = typeof createUserClassRequestSchema._output;
