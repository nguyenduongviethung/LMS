import { z } from "zod";

export const createSessionContentRequestSchema = z.object({
  sessionId: z.uuid(),
  contentId: z.uuid(),
});
export type CreateSessionContentRequest = z.infer<typeof createSessionContentRequestSchema>;
