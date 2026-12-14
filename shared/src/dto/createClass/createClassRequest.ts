import { z } from "zod";
import { CreateClassSchema } from "../../schema/class.schema";

export const createClassRequestSchema: z.ZodType<z.infer<typeof CreateClassSchema>> = CreateClassSchema;
export type CreateClassRequest = typeof createClassRequestSchema._output;
