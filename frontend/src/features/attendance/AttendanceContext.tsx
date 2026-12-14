import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
} from 'react';
import { AttendanceResponse } from "@shared/src/dto/getAttendance/getAttendanceResponse";
import { UpdateAttendanceRequest } from "@shared/src/dto/updateAttendance/updateAttendanceRequest";
import { api } from '../../lib/axios';
import { apiPaths } from '../../lib/apiPaths';
import { handleApiError } from '@/lib/handleApiError';

const convertDates = (attendance: AttendanceResponse): AttendanceResponse => ({
  ...attendance,
  userClass: {
    ...attendance.userClass,
    user: {
      ...attendance.userClass.user,
      ...(attendance.userClass.user.createdAt ? { createdAt: new Date(attendance.userClass.user.createdAt) } : {}),
      ...(attendance.userClass.user.updatedAt ? { updatedAt: new Date(attendance.userClass.user.updatedAt) } : {}),
    },
  },
  session: {
    ...attendance.session,
    startTime: attendance.session.startTime ? new Date(attendance.session.startTime) : null,
    createdAt: new Date(attendance.session.createdAt),
    updatedAt: new Date(attendance.session.updatedAt),
  }
})

/* ================================
   Context Type
================================ */

interface AttendanceContextType {
  attendances: AttendanceResponse[];
  fetchSessionAttendance: (sessionId: string) => Promise<void>;
  updateAttendance: (sessionId: string, userClassId: string, data: UpdateAttendanceRequest) => Promise<void>;
  ensureAttendance: (sessionId: string) => Promise<void>
}


const AttendanceContext = createContext<AttendanceContextType | undefined>(undefined);

/* ================================
   Hook
================================ */

export const useAttendance = (): AttendanceContextType => {
  const ctx = useContext(AttendanceContext);
  if (!ctx) {
    throw new Error('useAttendance must be used within AttendanceProvider');
  }
  return ctx;
};

/* ================================
   Provider
================================ */

export const AttendanceProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  /* ======================
     State
  ====================== */
  const [attendances, setAttendances] = useState<AttendanceResponse[]>([]);

  /* ======================
     Attendances API handlers
  ====================== */

  const fetchSessionAttendance = async (
    sessionId: string
  ): Promise<void> => {
    try {
      const res = await api.get<AttendanceResponse[]>(apiPaths.attendance.session(sessionId));
      setAttendances(res.data.map(attendance => convertDates(attendance)));
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const updateAttendance = async (sessionId: string, userClassId: string, data: UpdateAttendanceRequest): Promise<void> => {
    try {
      await api.put(`/sessions/${sessionId}/attendance/${userClassId}`, data);
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const ensureAttendance = async (sessionId: string): Promise<void> => {
    try {
      await api.post(`/sessions/${sessionId}/attendance/ensure`);
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  /* ======================
     Context value
  ====================== */

  const value: AttendanceContextType = {
    attendances,
    fetchSessionAttendance,
    updateAttendance,
    ensureAttendance,
  };

  return (
    <AttendanceContext.Provider value={value}>
      {children}
    </AttendanceContext.Provider>
  );
};