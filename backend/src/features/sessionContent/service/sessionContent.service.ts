import { SessionContentRepository } from "../repository/sessionContent.repository";
import { SessionContentResponse } from "@shared/src/dto/getSessionContent/getSessionContentResponse";
import { CreateSessionContentRequest } from "@shared/src/dto/createSessionContent/createSessionContentRequest";

export const SessionContentService = {
  async getBySessionIdAndContentId(sessionId: string, contentId: string): Promise<SessionContentResponse | null> {
    return SessionContentRepository.findBySessionIdAndContentId(sessionId, contentId);
  },

  async create(data: CreateSessionContentRequest): Promise<SessionContentResponse> {
    return SessionContentRepository.create(data);
  },

  async delete(sessionId: string, contentId: string): Promise<void> {
    return SessionContentRepository.delete(sessionId, contentId);
  },
};