import { z } from "zod";
import { UpdateClassSchema } from "../../schema/class.schema";

export const updateClassRequestSchema: z.ZodType<z.infer<typeof UpdateClassSchema>> = UpdateClassSchema;
export type UpdateClassRequest = typeof updateClassRequestSchema._output;
