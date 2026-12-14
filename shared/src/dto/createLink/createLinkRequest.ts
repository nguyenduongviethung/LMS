import { z } from "zod";

export const createLinkRequestSchema = z.object({
  filename: z.string().min(1),
  url: z.string().min(1),
});
export type CreateLinkRequest = z.infer<typeof createLinkRequestSchema>;
