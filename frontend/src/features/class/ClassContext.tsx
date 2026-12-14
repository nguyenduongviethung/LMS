import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
  use,
} from 'react';
import { ClassResponse } from "@shared/src/dto/getClass/getClassResponse";
import { CreateClassRequest } from "@shared/src/dto/createClass/createClassRequest";
import { UpdateClassRequest } from "@shared/src/dto/updateClass/updateClassRequest";
import { asWithData, WithData, unwrapData } from '../../lib/entityTypes';
import { api } from '../../lib/axios';
import { handleApiError } from '@/lib/handleApiError';

/* ================================
   Context Type
================================ */

interface ClassContextType {
  /* ===== Classes ===== */
  classes: WithData<ClassResponse>[];
  currentClass: WithData<ClassResponse> | null;

  fetchClasses: () => Promise<void>;
  fetchClass: (classId: string | number) => Promise<void>
  addClass: (classData: CreateClassRequest) => Promise<void>;
  updateClass: (classId: string | number, classData: UpdateClassRequest) => Promise<void>;
  deleteClass: (classId: string | number) => Promise<void>;

}

const ClassContext = createContext<ClassContextType | undefined>(undefined);

/* ================================
   Hook
================================ */

export const useClass = (): ClassContextType => {
  const ctx = useContext(ClassContext);
  if (!ctx) {
    throw new Error('useClass must be used within ClassProvider');
  }
  return ctx;
};

const convertClassDates = (cls: ClassResponse): ClassResponse => ({
  ...cls,
  createdAt: new Date(cls.createdAt),
  updatedAt: new Date(cls.updatedAt),
});

/* ================================
   Provider
================================ */

export const ClassProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  /* ======================
     State
  ====================== */

  const [classes, setClasses] = useState<WithData<ClassResponse>[]>([]);
  const [currentClass, setCurrrentClass] = useState<WithData<ClassResponse> | null>(null);

  /* ======================
     Classes API handlers
  ====================== */

  const fetchClasses = async () => {
    try {
      const res = await api.get<Array<ClassResponse | WithData<ClassResponse>>>('/classes');
      setClasses(res.data.map(cls => asWithData(convertClassDates(unwrapData(cls)))));
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const fetchClass = async (classId: string | number) => {
    try {
      const res = await api.get<ClassResponse | WithData<ClassResponse> | null>(`/classes/${classId}`);
      setCurrrentClass(res.data ? asWithData(convertClassDates(unwrapData(res.data))) : null);
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  }

  const addClass = async (classData: Omit<CreateClassRequest, 'classId'>) => {
    try {
      await api.post<ClassResponse>('/classes', classData);
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const updateClass = async (classId: string | number, classData: Partial<UpdateClassRequest>) => {
    try {
      await api.put<ClassResponse>(`/classes/${classId}`, classData);
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const deleteClass = async (classId: string | number) => {
    try {
      await api.delete(`/classes/${classId}`);
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  /* ======================
     Context value
  ====================== */

  const value: ClassContextType = {
    classes,
    currentClass,

    fetchClasses,
    fetchClass,
    addClass,
    updateClass,
    deleteClass,
  };

  return (
    <ClassContext.Provider value={value}>
      {children}
    </ClassContext.Provider>
  );
};