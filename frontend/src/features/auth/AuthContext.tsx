import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from '../../lib/axios';
import { apiPaths } from '../../lib/apiPaths';
import type { AuthUser } from '../../lib/role';
import axios from 'axios';

interface LoginResponse {
  accessToken: string;
  user: AuthUser;
}

interface AuthContextType {
  currentUser: AuthUser | null;
  login: (email: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const login = async (email: string, password: string) => {
    try {
      const { data } = await api.post<LoginResponse>(apiPaths.auth.login, { email, password });
      localStorage.setItem('accessToken', data.accessToken);
      localStorage.removeItem('bootstrapToken');
      localStorage.removeItem('roleProfiles');
      setCurrentUser(data.user);
      return null;
    } catch (error) {
      if (axios.isAxiosError<{ message?: string }>(error) && error.response?.data.message) {
        return error.response.data.message;
      }
      return 'Email hoặc mật khẩu không đúng!';
    }
  };

  const logout = async () => {
    try {
      await api.post(apiPaths.auth.logout);
    } catch {
      // Local logout must still complete if the API is unavailable.
    }
    localStorage.removeItem('accessToken');
    localStorage.removeItem('bootstrapToken');
    localStorage.removeItem('roleProfiles');
    setCurrentUser(null);
  };

  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('accessToken');
      if (!token) {
        localStorage.removeItem('bootstrapToken');
        localStorage.removeItem('roleProfiles');
        setLoading(false);
        return;
      }

      try {
        const meRes = await api.get<AuthUser>(apiPaths.auth.me);
        setCurrentUser(meRes.data);
      } catch {
        localStorage.removeItem('accessToken');
        setCurrentUser(null);
      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, []);

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        login,
        logout,
        isAuthenticated: !!currentUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
