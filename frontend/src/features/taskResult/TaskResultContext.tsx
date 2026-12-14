import React, { createContext, useContext, useState, ReactNode } from 'react';
import { SessionTaskResultResponse } from "@shared/src/dto/getSessionTaskResults/getSessionTaskResultsResponse";
import { UpdateTaskResultRequest } from "@shared/src/dto/updateTaskResult/updateTaskResultRequest";
import { api } from '../../lib/axios';
import { handleApiError } from '@/lib/handleApiError';

/* ================================
   Context Type
================================ */

interface TaskResultContextType {
  taskResults: SessionTaskResultResponse[];
  fetchSessionContentTaskResult: (sessionId: string, contentId: string) => Promise<void>;
  updateTaskResult: (sessionId: string, contentId: string, studentId: string, data: UpdateTaskResultRequest) => Promise<void>;
  ensureTaskResult: (sessionId: string, contentId: string) => Promise<void>
}


const TaskResultContext = createContext<TaskResultContextType | undefined>(undefined);

/* ================================
   Hook
================================ */

export const useTaskResult = (): TaskResultContextType => {
  const ctx = useContext(TaskResultContext);
  if (!ctx) {
    throw new Error('useTaskResult must be used within TaskResultProvider');
  }
  return ctx;
};

/* ================================
   Provider
================================ */

export const TaskResultProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  /* ======================
     State
  ====================== */
  const [taskResults, setTaskResults] = useState<SessionTaskResultResponse[]>([]);

  /* ======================
     TaskResults API handlers
  ====================== */

  const fetchSessionContentTaskResult = async (sessionId: string, contentId: string): Promise<void> => {
    const res = await api.get<SessionTaskResultResponse[]>(`/sessions/${sessionId}/contents/${contentId}/task-results`);
    setTaskResults(res.data);
  };

  const updateTaskResult = async (sessionId: string, contentId: string, studentId: string, data: UpdateTaskResultRequest): Promise<void> => {
    try {
      await api.put(
        `/contents/${contentId}/students/${studentId}/task-result?sessionId=${sessionId}`,
        data
      );
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const ensureTaskResult = async (sessionId: string, contentId: string): Promise<void> => {
    try {
      await api.post<SessionTaskResultResponse[]>(
        `/sessions/${sessionId}/contents/${contentId}/task-results/ensure`
      );
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  /* ======================
     Context value
  ====================== */

  const value: TaskResultContextType = {
    taskResults,
    fetchSessionContentTaskResult,
    updateTaskResult,
    ensureTaskResult,
  };

  return (
    <TaskResultContext.Provider value={value}>
      {children}
    </TaskResultContext.Provider>
  );
};