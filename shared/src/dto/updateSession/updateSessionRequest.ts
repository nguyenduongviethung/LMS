import { z } from "zod";
import { UpdateSessionSchema } from "../../schema/session.schema";

export const updateSessionRequestSchema = UpdateSessionSchema.extend({ startTime: z.coerce.date().nullable() });
export type UpdateSessionRequest = typeof updateSessionRequestSchema._output;
