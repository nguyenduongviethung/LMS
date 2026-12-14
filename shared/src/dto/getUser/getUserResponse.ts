import type { User } from "../../entity";
import type { UserRole } from "../../enums/user.enum";

export interface StudyProgressSummary {
  attendancePresent: number;
  attendanceRecorded: number;
  tasksCompleted: number;
  tasksStarted: number;
}

export interface UserResponse {
  userId: string; name: string; email?: string; phone?: string; birthDate: Date | null;
  studyPlace: string; workPlace: string; role: UserRole; status: User["status"];
  createdAt: Date; updatedAt: Date; deletedAt: Date | null;
  studyProgress?: StudyProgressSummary;
}

export const toUserResponse = (entity: UserResponse, includeContact = true): UserResponse => ({
  userId: entity.userId,
  name: entity.name,
  ...(includeContact && entity.email !== undefined ? { email: entity.email } : {}),
  ...(includeContact && entity.phone !== undefined ? { phone: entity.phone } : {}),
  birthDate: entity.birthDate,
  studyPlace: entity.studyPlace,
  workPlace: entity.workPlace,
  role: entity.role,
  status: entity.status,
  createdAt: entity.createdAt,
  updatedAt: entity.updatedAt,
  deletedAt: entity.deletedAt,
  ...(entity.studyProgress !== undefined ? { studyProgress: entity.studyProgress } : {}),
});

export class GetUserResponse implements UserResponse {
  userId!: string;
  name!: string;
  email!: string;
  phone!: string;
  birthDate!: Date | null;
  studyPlace!: string;
  workPlace!: string;
  role!: UserRole;
  status!: User["status"];
  createdAt!: Date;
  updatedAt!: Date;
  deletedAt!: Date | null;

  static from(entity: User): GetUserResponse {
    return {
      userId: entity.userId,
      name: entity.name,
      email: entity.email,
      phone: entity.phone,
      birthDate: entity.birthDate,
      studyPlace: entity.studyPlace,
      workPlace: entity.workPlace,
      role: entity.role,
      status: entity.status,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt,
    };
  }
}
