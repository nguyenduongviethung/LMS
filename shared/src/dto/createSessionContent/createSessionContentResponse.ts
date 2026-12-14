import type { SessionContent } from "../../entity";

export class CreateSessionContentResponse {
  sessionId!: string;
  contentId!: string;

  static from(entity: SessionContent): CreateSessionContentResponse {
    return { sessionId: entity.sessionId, contentId: entity.contentId };
  }
}
