import type { Session } from "../../entity";

export interface SessionResponse {
  sessionId: string; name: string; description: string; startTime: Date | null; duration: number | null;
  createdAt: Date; updatedAt: Date; class: { classId: string; name: string };
  templateSession: { templateSessionId: string | null; name: string; description: string | null } | null;
}

export class GetSessionResponse implements SessionResponse {
  sessionId!: string; name!: string; description!: string; startTime!: Date | null; duration!: number | null;
  createdAt!: Date; updatedAt!: Date; class!: SessionResponse["class"]; templateSession!: SessionResponse["templateSession"];

  static from(entity: Session & { class: SessionResponse["class"]; templateSession: SessionResponse["templateSession"] }): GetSessionResponse {
    return {
      sessionId: entity.sessionId, name: entity.name, description: entity.description, startTime: entity.startTime,
      duration: entity.duration, createdAt: entity.createdAt, updatedAt: entity.updatedAt,
      class: { classId: entity.class.classId, name: entity.class.name },
      templateSession: entity.templateSession && {
        templateSessionId: entity.templateSession.templateSessionId,
        name: entity.templateSession.name,
        description: entity.templateSession.description,
      },
    };
  }
}
