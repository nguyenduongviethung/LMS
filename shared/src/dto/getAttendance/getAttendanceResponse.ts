import type { Attendance } from "../../entity";
import type { SessionResponse } from "../getSession/getSessionResponse";
import type { UserIdentity } from "../../entity";

type SafeUser = Pick<UserIdentity, "userId" | "name"> & {
  email?: string; phone?: string; birthDate?: Date | null; studyPlace?: string; workPlace?: string;
  status?: string; createdAt?: Date; updatedAt?: Date; deletedAt?: Date | null;
};

export interface AttendanceResponse {
  userClassId: string;
  userClass: { userClassId: string; user: SafeUser };
  session: SessionResponse;
  status: Attendance["status"];
  note: string;
}

export class GetAttendanceResponse implements AttendanceResponse {
  userClassId!: string; userClass!: AttendanceResponse["userClass"]; session!: SessionResponse;
  status!: Attendance["status"]; note!: string;

  static from(entity: Attendance & { userClass: { userClassId: string; user: SafeUser }; session: SessionResponse }, includeContact = false): GetAttendanceResponse {
    const user = entity.userClass.user;
    return {
      userClassId: entity.userClassId,
      userClass: {
        userClassId: entity.userClass.userClassId,
        user: {
          userId: user.userId, name: user.name,
          ...(includeContact ? { email: user.email } : {}),
          ...(includeContact && user.phone !== undefined ? { phone: user.phone } : {}),
          ...(user.birthDate !== undefined ? { birthDate: user.birthDate } : {}),
          ...(user.studyPlace !== undefined ? { studyPlace: user.studyPlace } : {}),
          ...(user.workPlace !== undefined ? { workPlace: user.workPlace } : {}),
          ...(user.status !== undefined ? { status: user.status } : {}),
          ...(user.createdAt !== undefined ? { createdAt: user.createdAt } : {}),
          ...(user.updatedAt !== undefined ? { updatedAt: user.updatedAt } : {}),
          ...(user.deletedAt !== undefined ? { deletedAt: user.deletedAt } : {}),
        },
      },
      session: {
        sessionId: entity.session.sessionId,
        name: entity.session.name,
        description: entity.session.description,
        startTime: entity.session.startTime,
        duration: entity.session.duration,
        createdAt: entity.session.createdAt,
        updatedAt: entity.session.updatedAt,
        class: { classId: entity.session.class.classId, name: entity.session.class.name },
        templateSession: entity.session.templateSession && {
          templateSessionId: entity.session.templateSession.templateSessionId,
          name: entity.session.templateSession.name,
          description: entity.session.templateSession.description,
        },
      },
      status: entity.status, note: entity.note,
    };
  }
}
