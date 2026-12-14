import { z } from "zod";
import { CreateContentSchema } from "../../schema/content.schema";

export const createContentRequestSchema = CreateContentSchema.extend({
  deadline: z.coerce.date().nullable(),
});
export type CreateContentRequest = typeof createContentRequestSchema._output;
