import { NotFoundError } from "@/common/errors/NotFoundError";
import { prisma } from "../../../database/client";
import { sessionPublicSelect } from "./session.select";
import { SessionResponse } from "@shared/src/dto/getSession/getSessionResponse";
import { CreateSessionRequest } from "@shared/src/dto/createSession/createSessionRequest";
import { UpdateSessionRequest } from "@shared/src/dto/updateSession/updateSessionRequest";

function mapSessionToDTO(session: any): SessionResponse {
  return {
    sessionId: session.sessionId,
    name: session.name,
    description: session.description,
    startTime: session.startTime,
    duration: session.duration,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    class: session.class,
    templateSession: session.templateSession
      ? {
        templateSessionId: session.templateSession.templateSessionId,
        name: session.templateSession.name,
        description: session.templateSession.description,
      }
      : null,
  };
}


export const SessionRepository = {
  async findByIds(sessionIds: string[]): Promise<SessionResponse[]> {
    return prisma.session.findMany({
      where: {
        sessionId: { in: sessionIds },
        deletedAt: null
      },
      select: sessionPublicSelect,
    }).then(sessions => sessions.map((session) => {
      if (session === null) throw new NotFoundError('SESSION.NOT_FOUND');
      return mapSessionToDTO(session);
    }));
  },

  async findById(sessionId: string): Promise<SessionResponse | null> {
    const session = await prisma.session.findFirst({
      where: {
        sessionId,
        deletedAt: null
      },
      select: sessionPublicSelect,
    });
    return session ? mapSessionToDTO(session) : null;
  },

  async findByClassId(classId: string): Promise<SessionResponse[]> {
    return prisma.session.findMany({
      where: {
        deletedAt: null,
        classId
      },
      select: sessionPublicSelect,
    }).then(sessions => sessions.map(mapSessionToDTO));
  },

  async findByContentId(contentId: string): Promise<SessionResponse[]> {
    return prisma.session.findMany({
      where: {
        deletedAt: null,
        sessionContents: {
          some: {
            contentId,
            deletedAt: null,
          }
        }
      },
      select: sessionPublicSelect,
    }).then(sessions => sessions.map(mapSessionToDTO));
  },

  async createSesion(data: CreateSessionRequest): Promise<SessionResponse> {
    const { templateSessionId, ...rest } = data;
    return prisma.session.create({
      data: { ...rest, templateSessionId: templateSessionId ?? null },
      select: sessionPublicSelect,
    }).then(mapSessionToDTO);
  },

  async updateSession(sessionId: string, data: UpdateSessionRequest): Promise<SessionResponse> {
    const { templateSessionId, ...rest } = data;
    return prisma.session.update({
      where: { sessionId },
      data: { ...rest, ...(templateSessionId !== undefined ? { templateSessionId } : {}) },
      select: sessionPublicSelect
    }).then(mapSessionToDTO);
  },

  async deleteSession(sessionId: string): Promise<SessionResponse> {
    return prisma.session.update({
      where: { sessionId },
      data: { deletedAt: new Date() },
      select: sessionPublicSelect
    }).then(mapSessionToDTO);
  }
};
