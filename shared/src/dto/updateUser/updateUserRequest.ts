import { z } from "zod";
import { UpdateUserSchema } from "../../schema/user.schema";

export const updateUserRequestSchema = UpdateUserSchema.extend({ birthDate: z.coerce.date().nullable() });
export type UpdateUserRequest = typeof updateUserRequestSchema._output;
