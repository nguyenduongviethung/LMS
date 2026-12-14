import { GetAttendanceResponse } from "../getAttendance/getAttendanceResponse";
import type { AttendanceResponse } from "../getAttendance/getAttendanceResponse";

export class GetSessionAttendanceResponse {
  static from(entities: Parameters<typeof GetAttendanceResponse.from>[0][], includeContact = false): AttendanceResponse[] {
    return entities.map(entity => GetAttendanceResponse.from(entity, includeContact));
  }
}
