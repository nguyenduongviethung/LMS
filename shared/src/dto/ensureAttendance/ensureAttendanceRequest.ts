import { z } from "zod";

export const ensureAttendanceRequestSchema = z.array(z.object({ userClassId: z.uuid() }));
export type EnsureAttendanceRequest = z.infer<typeof ensureAttendanceRequestSchema>;
