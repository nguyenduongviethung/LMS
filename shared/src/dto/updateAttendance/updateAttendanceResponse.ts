import { GetAttendanceResponse } from "../getAttendance/getAttendanceResponse";

export class UpdateAttendanceResponse extends GetAttendanceResponse {
  static override from(entity: Parameters<typeof GetAttendanceResponse.from>[0], includeContact = false): UpdateAttendanceResponse {
    return GetAttendanceResponse.from(entity, includeContact);
  }
}
