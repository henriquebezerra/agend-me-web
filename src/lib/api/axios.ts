import axios, { AxiosError, type AxiosInstance, type AxiosRequestConfig } from 'axios';
import { API_BASE_URL, API_TIMEOUT } from '@/constants';
import { localization } from '@/localization/localization-manager';
import { useAuthStore } from '@/store/auth.store';
import type { User } from '@/types';

type ApiErrorPayload = {
  message?: string;
  violations?: Array<{ message?: string; field?: string }>;
  errors?: Array<{ message?: string }> | Record<string, string[]>;
};

const getErrorMessage = (error: AxiosError | unknown): string => {
  const payload = (error as AxiosError<ApiErrorPayload>)?.response?.data;

  if (payload && typeof payload === 'object') {
    if (typeof payload.message === 'string' && payload.message.trim()) {
      return payload.message;
    }

    if (Array.isArray(payload.violations) && payload.violations[0]?.message) {
      return payload.violations[0].message;
    }

    if (Array.isArray(payload.errors) && payload.errors[0]?.message) {
      return payload.errors[0].message;
    }

    if (payload.errors && typeof payload.errors === 'object') {
      const firstError = Object.values(payload.errors)[0];
      if (Array.isArray(firstError) && firstError[0]) {
        return firstError[0];
      }
    }
  }

  if (axios.isAxiosError(error) && error.message) {
    return error.message;
  }

  return 'Erro inesperado. Tente novamente.';
};

// ============================================================
// Axios Instance
// ============================================================

const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

const AUTH_URLS = {
  login: '/auth/login',
  refresh: '/auth/refresh',
  logout: '/auth/logout',
} as const;

const PUBLIC_URLS = [AUTH_URLS.login, AUTH_URLS.logout] as const;
const PUBLIC_POSTS = ['/usuario'] as const;

// ============================================================
// In-memory token helpers
// ============================================================

const getMemoryToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return useAuthStore.getState().user?.token ?? null;
};

const forceLogout = (): void => {
  if (typeof window === 'undefined') return;
  useAuthStore.getState().logout();
  if (window.location.pathname !== '/login') window.location.href = '/login';
};

// ============================================================
// Request Interceptor — attach Bearer token + CSRF header
// ============================================================

api.interceptors.request.use(
  (config) => {
    const isPublic =
      PUBLIC_URLS.some((url) => config.url?.includes(url)) ||
      (config.method?.toUpperCase() === 'POST' && PUBLIC_POSTS.some((url) => config.url?.includes(url)));
    const token = getMemoryToken();
    if (token && !isPublic) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    config.headers['Accept-Language'] =
      typeof window !== 'undefined' ? localization.languageTag : 'pt-BR';
    config.headers['X-Requested-With'] = 'XMLHttpRequest';
    return config;
  },
  (error) => Promise.reject(error),
);

// ============================================================
// Response Interceptor — lock+queue refresh token cycle
// ============================================================

type QueueItem = { resolve: (token: string) => void; reject: (err: unknown) => void };

let isRefreshing = false;
let pendingQueue: QueueItem[] = [];

const drainQueue = (token: string) => {
  pendingQueue.forEach((item) => item.resolve(token));
  pendingQueue = [];
};

const rejectQueue = (err: unknown) => {
  pendingQueue.forEach((item) => item.reject(err));
  pendingQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };
    const requestUrl = originalRequest?.url ?? '';
    const isAuthRequest = requestUrl.includes(AUTH_URLS.login) || requestUrl.includes(AUTH_URLS.refresh);

    if (error.response?.status === 429) {
      const retryAfter = error.response.headers['retry-after'];
      const seconds = retryAfter ? parseInt(retryAfter, 10) : NaN;
      const baseMessage = getErrorMessage(error);
      if (!isNaN(seconds) && seconds > 0) {
        const minutes = Math.ceil(seconds / 60);
        const timeLabel = minutes === 1 ? '1 minuto' : `${minutes} minutos`;
        return Promise.reject(new Error(`${baseMessage} Aguarde ${timeLabel}.`));
      }
      return Promise.reject(new Error(baseMessage));
    }

    if (error.response?.status !== 401 || isAuthRequest) {
      return Promise.reject(new Error(getErrorMessage(error)));
    }

    if (isRefreshing) {
      return new Promise<string>((resolve, reject) => {
        pendingQueue.push({ resolve, reject });
      }).then((newToken) => {
        originalRequest._retry = true;
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
        }
        return api(originalRequest);
      });
    }

    isRefreshing = true;
    originalRequest._retry = true;

    try {
      // Refresh token is in the HttpOnly cookie — sent automatically via withCredentials
      const { data: updatedUser } = await api.post<User>(
        AUTH_URLS.refresh,
        null,
        { headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } },
      );

      // Persist new access token in Zustand memory + renew session hint cookie
      useAuthStore.getState().login(updatedUser);

      drainQueue(updatedUser.token!);

      if (originalRequest.headers) {
        originalRequest.headers.Authorization = `Bearer ${updatedUser.token}`;
      }
      return api(originalRequest);
    } catch (refreshError) {
      rejectQueue(refreshError);
      forceLogout();
      return Promise.reject(new Error(getErrorMessage(refreshError)));
    } finally {
      isRefreshing = false;
    }
  },
);

export default api;
