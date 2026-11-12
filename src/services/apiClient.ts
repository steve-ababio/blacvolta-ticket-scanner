import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { ENV } from '@/config/env';
import { CredentialStorage } from '@/storage/secureStorage';

type SessionInvalidatedListener = (reason: 'expired' | 'revoked') => void;
let sessionListener: SessionInvalidatedListener | null = null;

export function onSessionInvalidated(listener: SessionInvalidatedListener) {
  sessionListener = listener;
  return () => {
    if (sessionListener === listener) {
      sessionListener = null;
    }
  };
}

export const apiClient = axios.create({
  baseURL: ENV.apiBaseUrl,
  timeout: ENV.apiTimeoutMs,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

const PUBLIC_AUTH_PATHS = ['/api/auth/login', '/api/auth/register', '/api/auth/refresh-token'];

apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const isPublic = PUBLIC_AUTH_PATHS.some((path) => config.url?.includes(path));
    if (!isPublic) {
      const token = await CredentialStorage.getAccessToken();
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let isRefreshing = false;
let pendingQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}> = [];

function flushQueue(error: unknown, token: string | null = null) {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else if (token) {
      resolve(token);
    }
  });
  pendingQueue = [];
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;

    const status = error.response?.status;
    const isAuthRoute = PUBLIC_AUTH_PATHS.some((path) =>
      originalRequest?.url?.includes(path)
    );

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthRoute) {
      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        }).then((newToken) => {
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
          }
          return apiClient(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = await CredentialStorage.getRefreshToken();
        if (!refreshToken) {
          throw new Error('No refresh token available');
        }

        const refreshResponse = await axios.post(
          `${ENV.apiBaseUrl}/api/auth/refresh-token`,
          { refreshToken },
          { timeout: 15000 }
        );

        const data = refreshResponse.data?.data || refreshResponse.data;
        const newAccessToken: string | undefined =
          data?.accessToken || data?.tokens?.accessToken;
        const newRefreshToken: string =
          data?.refreshToken || data?.tokens?.refreshToken || refreshToken;

        if (!newAccessToken) {
          throw new Error('Token refresh did not return an accessToken');
        }

        await CredentialStorage.saveTokens({
          accessToken: newAccessToken,
          refreshToken: newRefreshToken,
        });

        flushQueue(null, newAccessToken);
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        }
        return apiClient(originalRequest);
      } catch (refreshError) {
        flushQueue(refreshError, null);
        await CredentialStorage.clearSession();
        sessionListener?.('expired');
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    if (status === 403 && !isAuthRoute) {
      const data = error.response?.data as Record<string, unknown> | undefined;
      const msg = String(data?.message || data?.error || '').toLowerCase();
      if (msg.includes('suspend') || msg.includes('disable') || msg.includes('revok')) {
        await CredentialStorage.clearSession();
        sessionListener?.('revoked');
      }
    }

    return Promise.reject(error);
  }
);

