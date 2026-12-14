import { AttendanceRepository } from "../repository/attendance.repository";
import { AttendanceResponse } from "@shared/src/dto/getAttendance/getAttendanceResponse";
import { UpdateAttendanceRequest } from "@shared/src/dto/updateAttendance/updateAttendanceRequest";

export const AttendanceService = {
  async ensureAttendance(sessionId: string, userClassIds: string[]): Promise<AttendanceResponse[]> {
    await Promise.all(userClassIds.map(userClassId => AttendanceRepository.upsert(sessionId, userClassId)));
    await AttendanceRepository.deleteInvalidAttendance(sessionId, userClassIds);
    return AttendanceRepository.findByUserClassIdsAndSessionIds({ sessionIds: [sessionId] });
  },

  async getSessionAttendance(sessionId: string, activeMembersOnly = false): Promise<AttendanceResponse[]> {
    return AttendanceRepository.findByUserClassIdsAndSessionIds({ sessionIds: [sessionId], activeMembersOnly });
  },

  async getUserClassAttendance(userClassId: string): Promise<AttendanceResponse[]> {
    return AttendanceRepository.findByUserClassIdsAndSessionIds({ userClassIds: [userClassId] });
  },

  async updateAttendance(sessionId: string, userClassId: string, data: UpdateAttendanceRequest): Promise<AttendanceResponse> {
    await AttendanceRepository.upsert(sessionId, userClassId);
    return AttendanceRepository.updateAttendance(sessionId, userClassId, data);
  },

  async deleteAttendance(sessionId: string, userClassId: string): Promise<void> {
    await AttendanceRepository.deleteAttendance(sessionId, userClassId);
  }
}