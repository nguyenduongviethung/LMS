import type { User } from "../../entity";

export class GetUsersResponse {
  userId!: string;
  name!: string;
  role!: string;
  email?: string;
  phone?: string;
  birthDate!: Date | null;
  studyPlace!: string;
  workPlace!: string;
  status!: User["status"];
  createdAt!: Date;
  updatedAt!: Date;
  deletedAt!: Date | null;

  static from(entity: Pick<User, "userId" | "name" | "birthDate" | "studyPlace" | "workPlace" | "role" | "status" | "createdAt" | "updatedAt" | "deletedAt"> & { email?: string; phone?: string }, includeContact = false): GetUsersResponse {
    return {
      userId: entity.userId,
      name: entity.name,
      role: entity.role,
      ...(includeContact && entity.email !== undefined ? { email: entity.email } : {}),
      ...(includeContact && entity.phone !== undefined ? { phone: entity.phone } : {}),
      birthDate: entity.birthDate,
      studyPlace: entity.studyPlace,
      workPlace: entity.workPlace,
      status: entity.status,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt,
    };
  }
}
