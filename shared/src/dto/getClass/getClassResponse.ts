import type { Class } from "../../entity";
import type { UserClassRole } from "../../enums/userClass.enum";

export interface ClassResponse {
  classId: string; name: string; status: Class["status"]; description: string;
  schedules: { scheduleId: string; weekday: number; startTime: string; duration: number }[];
  defaultTuition: number | null; createdAt: Date; updatedAt: Date;
  currentUserRoles?: UserClassRole[];
}

export class GetClassResponse implements ClassResponse {
  classId!: string; name!: Class["name"]; status!: Class["status"]; description!: string;
  schedules!: ClassResponse["schedules"]; defaultTuition!: number | null; createdAt!: Date; updatedAt!: Date;

  static from(entity: Class & { schedules?: Class["schedules"] }): GetClassResponse {
    return {
      classId: entity.classId, name: entity.name, status: entity.status, description: entity.description,
      schedules: (entity.schedules ?? []).map(({ scheduleId, weekday, startTime, duration }) => ({ scheduleId, weekday, startTime, duration })),
      defaultTuition: entity.defaultTuition, createdAt: entity.createdAt, updatedAt: entity.updatedAt,
    };
  }
}
