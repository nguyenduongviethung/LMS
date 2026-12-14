import { AttendanceStatus } from "@shared/src/enums/attendance.enum";
import { Prisma } from "@prisma/client";
import { prisma } from "../../../database/client";
import { AttendanceResponse } from "@shared/src/dto/getAttendance/getAttendanceResponse";
import { UpdateAttendanceRequest } from "@shared/src/dto/updateAttendance/updateAttendanceRequest";
import { attendancePublicSelect } from "./attendance.select";
import { withAssignedRole } from "../../user/repository/user.repository";
import { assertUserClassRole } from "@/common/utils/userClassValidation.util";
import { UserClassRole, UserClassStatus } from "@shared/src/enums/userClass.enum";
import { UserStatus } from "@shared/src/enums/user.enum";

type SelectedAttendance = Prisma.AttendanceGetPayload<{ select: typeof attendancePublicSelect }>;

const withAssignedUserRole = (attendance: SelectedAttendance): AttendanceResponse => ({
  ...attendance,
  userClass: {
    ...attendance.userClass,
    user: withAssignedRole(attendance.userClass.user),
  },
});

export const AttendanceRepository = {
  async upsert(sessionId: string, userClassId: string): Promise<AttendanceResponse> {
    const attendance = await prisma.$transaction(async transaction => {
      const session = await transaction.session.findFirst({
        where: { sessionId, deletedAt: null },
        select: { classId: true },
      });
      if (!session) throw new Error("SESSION.NOT_FOUND");
      await assertUserClassRole(transaction, userClassId, session.classId, [UserClassRole.STUDENT]);
      return transaction.attendance.upsert({
        where: { userClassId_sessionId: { sessionId, userClassId } },
        create: { userClassId, sessionId, status: AttendanceStatus.NOT_TAKEN, note: "" },
        update: { deletedAt: null },
        select: attendancePublicSelect,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return withAssignedUserRole(attendance);
  },

  async findByUserClassIdsAndSessionIds({
    userClassIds,
    sessionIds,
    activeMembersOnly = false,
  }: { userClassIds?: string[], sessionIds?: string[], activeMembersOnly?: boolean }): Promise<AttendanceResponse[]> {
    const attendances = await prisma.attendance.findMany({
      where: {
        deletedAt: null,
        ...(userClassIds && { userClassId: { in: userClassIds } }),
        ...(sessionIds && { sessionId: { in: sessionIds } }),
        ...(activeMembersOnly
          ? { userClass: { status: UserClassStatus.ACTIVE, user: { status: UserStatus.ACTIVE } } }
          : {}),
      },
      select: attendancePublicSelect,
    });
    return attendances.map(withAssignedUserRole);
  },

  async updateAttendance(sessionId: string, userClassId: string, data: UpdateAttendanceRequest): Promise<AttendanceResponse> {
    const attendance = await prisma.$transaction(async transaction => {
      const session = await transaction.session.findFirst({
        where: { sessionId, deletedAt: null },
        select: { classId: true },
      });
      if (!session) throw new Error("SESSION.NOT_FOUND");
      await assertUserClassRole(transaction, userClassId, session.classId, [UserClassRole.STUDENT]);
      return transaction.attendance.update({
        where: { userClassId_sessionId: { sessionId, userClassId } },
        data,
        select: attendancePublicSelect,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return withAssignedUserRole(attendance);
  },

  async deleteAttendance(sessionId: string, userClassId: string): Promise<void> {
    await prisma.attendance.updateMany({
      where: { sessionId, userClassId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
  },

  async deleteInvalidAttendance(sessionId: string, userClassIds: string[]): Promise<number> {
    return prisma.attendance.updateMany({
      where: {
        sessionId,
        userClassId: { notIn: userClassIds },
      },
      data: {
        deletedAt: new Date()
      }
    }).then(result => result.count);
  }
};
