import { z } from "zod";
import { AttendanceStatus } from "../../enums/attendance.enum";

export const updateAttendanceRequestSchema = z.object({
  status: z.enum(AttendanceStatus),
  note: z.string(),
});
export type UpdateAttendanceRequest = z.infer<typeof updateAttendanceRequestSchema>;
