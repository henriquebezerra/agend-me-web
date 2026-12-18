import axios from 'axios';
import { API_BASE_URL } from '@/constants';
import { useAuthStore } from '@/store/auth.store';
import type { User } from '@/types';

// Single-flight refresh: at most one POST /auth/refresh in flight at any time.
// Both AuthProvider bootstrap and the Axios interceptor use this function so
// they share the same promise instead of racing with each other.

let inFlightRefresh: Promise<string> | null = null;

export function refreshSession(): Promise<string> {
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = axios
    .post<User>(`${API_BASE_URL}/auth/refresh`, null, {
      withCredentials: true,
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
    })
    .then((res) => {
      // login() persists to Zustand memory + sets session hint cookie
      useAuthStore.getState().login(res.data);
      return res.data.token!;
    })
    .finally(() => {
      inFlightRefresh = null;
    });

  return inFlightRefresh;
}
