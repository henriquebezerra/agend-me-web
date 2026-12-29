import axios, { AxiosError, type AxiosInstance, type AxiosRequestConfig } from 'axios';
import { toast } from 'sonner';
import { API_BASE_URL, API_TIMEOUT } from '@/constants';
import { localization } from '@/localization/localization-manager';
import { useAuthStore } from '@/store/auth.store';
import { refreshSession } from '@/lib/api/refresh-session';

type ApiErrorPayload = {
  message?: string;
  codigo?: string;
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
// Response Interceptor — single-flight refresh token cycle
// ============================================================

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

    if (error.response?.status === 403) {
      const payload = error.response.data as ApiErrorPayload | undefined;
      if (payload?.codigo === 'ASSINATURA_VENCIDA') {
        const current = useAuthStore.getState().user;
        if (current) {
          useAuthStore.getState().setUser({ ...current, statusAssinatura: 'BLOQUEADA' });
        }
        toast.error(getErrorMessage(error));
      }
      return Promise.reject(new Error(getErrorMessage(error)));
    }

    if (error.response?.status !== 401 || isAuthRequest) {
      return Promise.reject(new Error(getErrorMessage(error)));
    }

    // Avoid retrying a request that already went through refresh once
    if (originalRequest._retry) {
      forceLogout();
      return Promise.reject(new Error(getErrorMessage(error)));
    }

    originalRequest._retry = true;

    // Token that was used in the failed request
    const tokenUsed =
      typeof originalRequest.headers?.Authorization === 'string'
        ? originalRequest.headers.Authorization.replace('Bearer ', '')
        : null;
    const currentToken = getMemoryToken();

    // If in-memory token already rotated (bootstrap refresh finished first),
    // just retry with the current token — no extra refresh needed.
    if (currentToken && tokenUsed && currentToken !== tokenUsed) {
      originalRequest.headers = { ...originalRequest.headers, Authorization: `Bearer ${currentToken}` };
      return api(originalRequest);
    }

    // Single-flight refresh shared with AuthProvider bootstrap
    try {
      const newToken = await refreshSession();
      originalRequest.headers = { ...originalRequest.headers, Authorization: `Bearer ${newToken}` };
      return api(originalRequest);
    } catch (refreshError) {
      forceLogout();
      return Promise.reject(new Error(getErrorMessage(refreshError)));
    }
  },
);

export default api;
