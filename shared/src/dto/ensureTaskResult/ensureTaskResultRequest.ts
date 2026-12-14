import { z } from "zod";

export const ensureTaskResultRequestSchema = z.array(z.object({ userClassId: z.uuid() }));
export type EnsureTaskResultRequest = z.infer<typeof ensureTaskResultRequestSchema>;
