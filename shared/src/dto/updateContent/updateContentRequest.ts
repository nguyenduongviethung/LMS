import { z } from "zod";
import { UpdateContentSchema } from "../../schema/content.schema";

export const updateContentRequestSchema = UpdateContentSchema.extend({
  deadline: z.coerce.date().nullable(),
});
export type UpdateContentRequest = typeof updateContentRequestSchema._output;
