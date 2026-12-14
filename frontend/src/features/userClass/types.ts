import { ClassResponse } from "@shared/src/dto/getClass/getClassResponse";
import { UserResponse } from "@shared/src/dto/getUser/getUserResponse";
import type { UserClassRole, UserClassStatus } from "@shared/src/enums/userClass.enum";

export interface UserClassPublicDTO {
  userClassId: string;
  user: UserResponse;
  class: ClassResponse;
  role: UserClassRole;
  status: UserClassStatus;
  enrolledAt: Date;
  classUserCount?: number;
}

export interface CreateUserClassDTO {
  userId: string;
  classId: string;
  role: UserClassRole;
  status?: UserClassStatus;
  enrolledAt?: Date;
}

export interface UpdateUserClassDTO {
  role?: UserClassRole;
  status?: UserClassStatus;
  enrolledAt?: Date;
}
