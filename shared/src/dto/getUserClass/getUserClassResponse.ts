import type { UserClass } from "../../entity";
import type { UserResponse } from "../getUser/getUserResponse";
import type { ClassResponse } from "../getClass/getClassResponse";
import type { UserClassRole, UserClassStatus } from "../../enums/userClass.enum";

export interface UserClassResponse {
  userClassId: string; role: UserClassRole; user: UserResponse; class: ClassResponse;
  status: UserClassStatus; enrolledAt: Date; deletedAt: Date | null;
  classUserCount?: number;
}

export class GetUserClassResponse implements UserClassResponse {
  userClassId!: string; role!: UserClassRole; user!: UserResponse; class!: ClassResponse;
  status!: UserClassStatus; enrolledAt!: Date; deletedAt!: Date | null;
  classUserCount?: number;

  static from(
    entity: Pick<UserClass, "userClassId" | "role" | "status" | "enrolledAt" | "deletedAt">
      & { user: UserResponse; class: ClassResponse },
    includeContact = false,
  ): GetUserClassResponse {
    return {
      userClassId: entity.userClassId,
      role: entity.role,
      status: entity.status,
      user: {
        userId: entity.user.userId,
        name: entity.user.name,
        ...(includeContact && entity.user.email !== undefined ? { email: entity.user.email } : {}),
        ...(includeContact && entity.user.phone !== undefined ? { phone: entity.user.phone } : {}),
        birthDate: entity.user.birthDate,
        studyPlace: entity.user.studyPlace,
        workPlace: entity.user.workPlace,
        role: entity.user.role,
        status: entity.user.status,
        createdAt: entity.user.createdAt,
        updatedAt: entity.user.updatedAt,
        deletedAt: entity.user.deletedAt,
      },
      class: {
        classId: entity.class.classId,
        name: entity.class.name,
        status: entity.class.status,
        description: entity.class.description,
        schedules: entity.class.schedules.map(({ scheduleId, weekday, startTime, duration }) => ({ scheduleId, weekday, startTime, duration })),
        defaultTuition: entity.class.defaultTuition,
        createdAt: entity.class.createdAt,
        updatedAt: entity.class.updatedAt,
      },
      enrolledAt: entity.enrolledAt,
      deletedAt: entity.deletedAt,
    };
  }
}
