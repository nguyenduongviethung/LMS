import type { Session } from "../../entity";

export class CreateSessionResponse {
  sessionId!: string;
  classId!: string;
  templateSessionId!: string | null;
  name!: string;
  description!: string;
  startTime!: Date | null;
  duration!: number | null;
  createdAt!: Date;
  updatedAt!: Date;

  static from(entity: Session): CreateSessionResponse {
    return {
      sessionId: entity.sessionId,
      classId: entity.classId,
      templateSessionId: entity.templateSessionId,
      name: entity.name,
      description: entity.description,
      startTime: entity.startTime,
      duration: entity.duration,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
