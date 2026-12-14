import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
} from 'react';
import { UserResponse } from "@shared/src/dto/getUser/getUserResponse";
import { CreateUserRequest } from "@shared/src/dto/createUser/createUserRequest";
import { UpdateUserRequest } from "@shared/src/dto/updateUser/updateUserRequest";
import { asWithData, unwrapData, WithData } from '../../lib/entityTypes';
import { api } from '../../lib/axios';
import { handleApiError } from '@/lib/handleApiError';
import { UserStatus } from '@shared/src/enums/user.enum';

/* ================================
   Context Type
================================ */

interface UserContextType {
  /* ===== Users ===== */
  users: WithData<UserResponse>[];
  currentUser: WithData<UserResponse> | null;

  fetchUsers: () => Promise<void>;
  fetchUser: (userId: string | number) => Promise<void>
  addUser: (user: CreateUserRequest) => Promise<void>;
  updateUser: (userId: string | number, user: UpdateUserRequest) => Promise<void>;
  deleteUser: (userId: string | number) => Promise<void>;
  updateStatus: (userId: string | number, status: UserStatus) => Promise<void>;

}

const UserContext = createContext<UserContextType | undefined>(undefined);

/* ================================
   Hook
================================ */

export const useUser = (): UserContextType => {
  const ctx = useContext(UserContext);
  if (!ctx) {
    throw new Error('useUser must be used within UserProvider');
  }
  return ctx;
};

/* ================================
   Provider
================================ */

const convertUserDate = <T extends { createdAt: string | Date; updatedAt: string | Date }>(
  user: T
): T & { createdAt: Date; updatedAt: Date } => {
  return {
    ...user,
    createdAt: new Date(user.createdAt),
    updatedAt: new Date(user.updatedAt),
  };
};

export const UserProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  /* ======================
     State
  ====================== */

  const [users, setUsers] = useState<WithData<UserResponse>[]>([]);
  const [currentUser, setCurrentUser] = useState<WithData<UserResponse> | null>(null);

  /* ======================
     Users API handlers
  ====================== */

  const fetchUsers = async () => {
    try {
      const res = await api.get<Array<UserResponse | WithData<UserResponse>>>('/users');
      setUsers(res.data.map(user => asWithData(convertUserDate(unwrapData(user)))));
    } catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const fetchUser = async (userId: string | number) => {
    try {
      const res = await api.get<UserResponse | WithData<UserResponse>>(`/users/${userId}`);
      setCurrentUser(res.data ? asWithData(convertUserDate(unwrapData(res.data))) : null);
    } catch (error) {
      handleApiError(error);
      throw error;
    }
  }

  const addUser = async (user: CreateUserRequest) => {
    try {
      await api.post<UserResponse>('/users', user);
    } catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const updateUser = async (userId: string | number, userData: UpdateUserRequest) => {
    try {
      await api.put<UserResponse>(`/users/${userId}`, userData);
    } catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const deleteUser = async (userId: string | number) => {
    try {
      await api.delete(`/users/${userId}`);
    } catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  const updateStatus = async (userId: string | number, status: UserStatus) => {
    try {
      await api.patch<UserResponse>(`/users/${userId}/status`, { status });
    } catch (error) {
      handleApiError(error);
      throw error;
    }
  };

  /* ======================
     Context value
  ====================== */

  const value: UserContextType = {
    users,
    currentUser,

    fetchUsers,
    fetchUser,
    addUser,
    updateUser,
    deleteUser,
    updateStatus,
  };

  return (
    <UserContext.Provider value={value}>
      {children}
    </UserContext.Provider>
  );
};