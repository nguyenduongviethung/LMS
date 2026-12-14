import { SessionRepository } from "../repository/session.repository";
import { NotFoundError } from "../../../common/errors/NotFoundError";
import { SessionResponse } from "@shared/src/dto/getSession/getSessionResponse";
import { CreateSessionRequest } from "@shared/src/dto/createSession/createSessionRequest";
import { UpdateSessionRequest } from "@shared/src/dto/updateSession/updateSessionRequest";

export const SessionService = {
  async getByIdRaw(sessionId: string): Promise<SessionResponse> {
    const session = await SessionRepository.findById(sessionId);
    if (!session) {
      throw new NotFoundError("SESSION.NOT_FOUND");
    }
    return session;
  },

  async getById(sessionId: string): Promise<SessionResponse> {
    const session = await SessionRepository.findById(sessionId);
    if (!session) {
      throw new NotFoundError("SESSION.NOT_FOUND");
    }
    return session;
  },

  async getByClassId(classId: string): Promise<SessionResponse[]> {
    return SessionRepository.findByClassId(classId);
  },

  async getByContentId(contentId: string): Promise<SessionResponse[]> {
    return SessionRepository.findByContentId(contentId);
  },

  async createSession(data: CreateSessionRequest): Promise<SessionResponse> {
    return SessionRepository.createSesion(data);
  },

  async updateSession(sessionId: string, data: UpdateSessionRequest): Promise<SessionResponse> {
    return SessionRepository.updateSession(sessionId, data);
  },

  async deleteSession(sessionId: string): Promise<SessionResponse> {
    return SessionRepository.deleteSession(sessionId);
  }
};