import type { Content } from "../../entity";

export class CreateContentResponse {
  contentId!: string;
  name!: string;
  description!: string;
  deadline!: Date | null;
  requiredScore!: number | null;
  type!: Content["type"];
  createdAt!: Date;
  updatedAt!: Date;

  static from(entity: Content): CreateContentResponse {
    return {
      contentId: entity.contentId,
      name: entity.name,
      description: entity.description,
      deadline: entity.deadline,
      requiredScore: entity.requiredScore,
      type: entity.type,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
