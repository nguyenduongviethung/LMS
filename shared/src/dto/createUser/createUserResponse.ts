import type { User } from "../../entity";

export class CreateUserResponse {
  userId!: string;
  name!: string;
  email!: string;
  phone!: string;
  birthDate!: Date | null;
  studyPlace!: string;
  workPlace!: string;
  status!: User["status"];
  createdAt!: Date;
  updatedAt!: Date;
  deletedAt!: Date | null;

  static from(entity: User): CreateUserResponse {
    return {
      userId: entity.userId,
      name: entity.name,
      email: entity.email,
      phone: entity.phone,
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
