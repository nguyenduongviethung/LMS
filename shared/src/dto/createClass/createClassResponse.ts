import type { Class } from "../../entity";

export class CreateClassResponse {
  classId!: string;
  name!: string;
  status!: Class["status"];
  description!: string;
  defaultTuition!: number | null;
  createdAt!: Date;
  updatedAt!: Date;

  static from(entity: Class): CreateClassResponse {
    return {
      classId: entity.classId,
      name: entity.name,
      status: entity.status,
      description: entity.description,
      defaultTuition: entity.defaultTuition,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
