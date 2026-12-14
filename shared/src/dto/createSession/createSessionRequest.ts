import { z } from "zod";
import { CreateSessionSchema } from "../../schema/session.schema";

export const createSessionRequestSchema = CreateSessionSchema.extend({ startTime: z.coerce.date().nullable() });
export type CreateSessionRequest = typeof createSessionRequestSchema._output;
