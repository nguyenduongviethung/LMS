import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
} from 'react';
import { api } from '../../lib/axios';
import { CreateUserClassDTO, UpdateUserClassDTO, UserClassPublicDTO } from './types';
import { asWithData, WithData } from '../../lib/entityTypes';
import { UserClassResponse } from '@shared/src/dto/getUserClass/getUserClassResponse';
import { handleApiError } from '@/lib/handleApiError';

/* ================================
   Context Type
================================ */

interface UserClassContextType {
  userClasses: WithData<UserClassPublicDTO>[];

  fetchUserClasses: (userId: string) => Promise<void>;
  createUserClass: (userClassData: CreateUserClassDTO) => Promise<void>;
  updateUserClass: (userClassId: string | number, userClassData: UpdateUserClassDTO) => Promise<void>;
  deleteUserClass: (userClassId: string | number) => Promise<void>
}


const UserClassContext = createContext<UserClassContextType | undefined>(undefined);

/* ================================
   Hook
================================ */

export const useUserClass = (): UserClassContextType => {
  const ctx = useContext(UserClassContext);
  if (!ctx) {
    throw new Error('useUserClass must be used within UserClassProvider');
  }
  return ctx;
};

const convertUserClassDates = (userClass: UserClassResponse): UserClassPublicDTO => ({
    ...userClass,
    user: {
      ...userClass.user,
      createdAt: new Date(userClass.user.createdAt),
      updatedAt: new Date(userClass.user.updatedAt),
      deletedAt: userClass.user.deletedAt ? new Date(userClass.user.deletedAt) : null,
    },
    class: {
      ...userClass.class,
      createdAt: new Date(userClass.class.createdAt),
      updatedAt: new Date(userClass.class.updatedAt),
    },
    enrolledAt: new Date(userClass.enrolledAt)
  });

/* ================================
   Provider
================================ */

export const UserClassProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  /* ======================
     State
  ====================== */
  const [userClasses, setUserClasses] = useState<WithData<UserClassPublicDTO>[]>([]);

  /* ======================
     UserClasses API handlers
  ====================== */
  const fetchUserClasses = async (userId: string) => {
    try {
      const { data: resData } = await api.get<UserClassResponse[]>(
        `/users/${userId}/classes`,
      );

      setUserClasses(resData.map(membership => asWithData(convertUserClassDates(membership))));
    } catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const createUserClass = async (userClassData: CreateUserClassDTO): Promise<void> => {
    try {
      await api.post('/user-classes', userClassData);
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  }

  const updateUserClass = async (userClassId: string | number, userClassData: UpdateUserClassDTO): Promise<void> => {
    try {
      await api.put(`/user-classes/${userClassId}`, userClassData);
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const deleteUserClass = async (userClassId: string | number): Promise<void> => {
    try {
      await api.delete(`/user-classes/${userClassId}`);
    }
    catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  /* ======================
     Context value
  ====================== */

  const value: UserClassContextType = {
    userClasses,
    fetchUserClasses,
    createUserClass,
    updateUserClass,
    deleteUserClass
  };

  return (
    <UserClassContext.Provider value={value}>
      {children}
    </UserClassContext.Provider>
  );
};