import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
} from 'react';
import { SessionResponse } from "@shared/src/dto/getSession/getSessionResponse";
import { CreateSessionRequest } from "@shared/src/dto/createSession/createSessionRequest";
import { UpdateSessionRequest } from "@shared/src/dto/updateSession/updateSessionRequest";
import { asWithData, unwrapData, WithData } from '../../lib/entityTypes';
import { api } from '../../lib/axios';
import { handleApiError } from '@/lib/handleApiError';

/* ================================
   Context Type
================================ */

interface SessionContextType {
  /* ===== Sessions ===== */
  sessions: WithData<SessionResponse>[];
  currentSession: WithData<SessionResponse> | null;

  fetchSessions: (classId: string) => Promise<WithData<SessionResponse>[]>;
  fetchSession: (sessionId: string) => Promise<void>;
  addSession: (sessionData: CreateSessionRequest) => Promise<void>;
  updateSession: (sessionId: string, sessionData: UpdateSessionRequest) => Promise<void>;
  deleteSession: (sessionId: string) => Promise<void>;

}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

/* ================================
   Hook
================================ */

export const useSession = (): SessionContextType => {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSession must be used within SessionProvider');
  }
  return ctx;
};

const convertSessionDates = (session: SessionResponse): SessionResponse => ({
    ...session,
    createdAt: new Date(session.createdAt),
    updatedAt: new Date(session.updatedAt),
    startTime: session.startTime
      ? new Date(session.startTime)
      : null,
  });

/* ================================
   Provider
================================ */

export const SessionProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  /* ======================
     State
  ====================== */

  const [sessions, setSessions] = useState<WithData<SessionResponse>[]>([]);
  const [currentSession, setCurrentSession] = useState<WithData<SessionResponse> | null>(null);

  /* ======================
     Sessions API handlers
  ====================== */

  const fetchSessions =
    async (classId: string) => {
      try {
        const res = await api.get<Array<SessionResponse | WithData<SessionResponse>>>(`/classes/${classId}/sessions`);
        const nextSessions = res.data.map(session => asWithData(convertSessionDates(unwrapData(session))));
        setSessions(nextSessions);
        return nextSessions;
      }
      catch (error) {
        handleApiError(error);
        throw error;
      }
    };

  const fetchSession = async (sessionId: string) => {
    try {
      const res = await api.get<SessionResponse | WithData<SessionResponse>>(`/sessions/${sessionId}`);
      setCurrentSession(res.data ? asWithData(convertSessionDates(unwrapData(res.data))) : null);
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const addSession = async (sessionData: CreateSessionRequest) => {
    try {
      await api.post('/sessions', sessionData);
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const updateSession = async (sessionId: string, sessionData: UpdateSessionRequest) => {
    try {
      await api.put(`/sessions/${sessionId}`, sessionData);
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const deleteSession = async (sessionId: string) => {
    try {
      await api.delete(`/sessions/${sessionId}`);
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  /* ======================
     Context value
  ====================== */

  const value: SessionContextType = {
    sessions,
    currentSession,

    fetchSessions,
    fetchSession,
    addSession,
    updateSession,
    deleteSession,
  };

  return (
    <SessionContext.Provider value={value}>
      {children}
    </SessionContext.Provider>
  );
};