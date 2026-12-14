import { z } from "zod"

export const CreateSessionSchema = z.object({
  templateSessionId: z.uuid().nullable().optional(),
  classId: z.uuid(),
  name: z.string(),
  description: z.string(),
  startTime: z.date().nullable(),
  duration: z.number().nullable()
});

export const UpdateSessionSchema = CreateSessionSchema;
