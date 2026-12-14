import axios from "axios";
import { apiPaths } from "./apiPaths";

const isProd = import.meta.env.PROD;

export const api = axios.create({
  baseURL: isProd ? "/api" : import.meta.env.VITE_API_URL,
  withCredentials: true, // gửi cookie (refresh token)
});

const refreshApi = axios.create({
  baseURL: isProd ? "/api" : import.meta.env.VITE_API_URL,
  withCredentials: true,
});

let refreshRequest: Promise<string> | null = null;
let redirectingToLogin = false;

const refreshAccessToken = () => {
  if (!refreshRequest) {
    refreshRequest = refreshApi
      .post<{ accessToken: string }>(apiPaths.auth.refresh)
      .then(({ data }) => {
        localStorage.setItem("accessToken", data.accessToken);
        return data.accessToken;
      })
      .finally(() => {
        refreshRequest = null;
      });
  }
  return refreshRequest;
};

const redirectToLogin = () => {
  localStorage.removeItem("accessToken");
  localStorage.removeItem("bootstrapToken");
  localStorage.removeItem("roleProfiles");
  if (!redirectingToLogin) {
    redirectingToLogin = true;
    window.location.replace("/login");
  }
};

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");

  if (config.url !== apiPaths.auth.login && token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  res => res,
  async error => {
    const originalRequest = error.config;
    if (!originalRequest) return Promise.reject(error);

    // tránh loop refresh chính nó
    if (originalRequest.url?.includes(apiPaths.auth.refresh)
      || originalRequest.url?.includes(apiPaths.auth.login)
      || originalRequest.url?.includes(apiPaths.auth.logout)) {
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const currentToken = localStorage.getItem("accessToken");
      const requestAuthorization = originalRequest.headers?.Authorization;

      if (currentToken && requestAuthorization && requestAuthorization !== `Bearer ${currentToken}`) {
        originalRequest.headers.Authorization = `Bearer ${currentToken}`;
        return api(originalRequest);
      }

      try {
        const newAccessToken = await refreshAccessToken();
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        if (axios.isAxiosError(refreshError) && refreshError.response?.status === 401) {
          redirectToLogin();
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);
