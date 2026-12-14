import { z } from "zod";
import { CreateUserSchema } from "../../schema/user.schema";

export const createUserRequestSchema = CreateUserSchema.extend({ birthDate: z.coerce.date().nullable() });
export type CreateUserRequest = typeof createUserRequestSchema._output;
