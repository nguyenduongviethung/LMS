import { z } from "zod";
import { TaskResultStatus } from "../../enums/taskResult.enum";

export const updateTaskResultRequestSchema = z.object({
  status: z.enum(TaskResultStatus),
  score: z.number().nullable(),
  reviews: z.string(),
});

export const updateTaskResultQuerySchema = z.object({
  sessionId: z.uuid(),
});

export type UpdateTaskResultRequest = z.infer<typeof updateTaskResultRequestSchema>;
