import axios from 'axios';
import { API_BASE_URL, STORAGE_KEYS } from '@/constants';
import { useAuthStore } from '@/store/auth.store';
import { broadcastAuth, getLastRefreshAt } from '@/lib/auth/tab-sync';
import type { User } from '@/types';

// Single-flight refresh: at most one POST /auth/refresh in flight on this tab.
// Both AuthProvider bootstrap and the Axios interceptor use this function so
// they share the same promise instead of racing within the same tab.

const LOCK_NAME = 'agendme-refresh';
// If another tab refreshed within this window, the browser cookie is already fresh.
const RECENT_REFRESH_WINDOW_MS = 10_000;

let inFlightRefresh: Promise<string> | null = null;

function supportsWebLocks(): boolean {
  return typeof navigator !== 'undefined' && 'locks' in navigator;
}

function hasSessionHintCookie(): boolean {
  if (typeof document === 'undefined') return false;
  return document.cookie.split(';').some((c) => c.trim().startsWith(`${STORAGE_KEYS.SESSION_HINT}=1`));
}

async function doHttpRefresh(): Promise<string> {
  const res = await axios.post<User>(`${API_BASE_URL}/auth/refresh`, null, {
    withCredentials: true,
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
  });
  // login() persists to Zustand memory + sets session hint cookie + broadcasts 'login'.
  useAuthStore.getState().login(res.data);
  // Also send 'refresh' so other tabs can update their lastRefreshAt timestamp.
  broadcastAuth('refresh', res.data.id != null ? String(res.data.id) : undefined);
  return res.data.token!;
}

// Wraps doHttpRefresh with a one-shot retry when the first attempt returns 401
// and another tab just refreshed (race condition without Web Locks, e.g. Safari < 16).
async function doHttpRefreshWithRetry(): Promise<string> {
  try {
    return await doHttpRefresh();
  } catch (err: unknown) {
    const is401 =
      typeof err === 'object' &&
      err !== null &&
      'response' in err &&
      (err as { response?: { status?: number } }).response?.status === 401;

    if (is401) {
      const timeSinceOtherRefresh = Date.now() - getLastRefreshAt();
      if (timeSinceOtherRefresh < RECENT_REFRESH_WINDOW_MS && hasSessionHintCookie()) {
        // Another tab refreshed and rotated the cookie while we were in flight.
        // The browser now has the fresh cookie — retry once with it.
        return doHttpRefresh();
      }
    }
    throw err;
  }
}

export function refreshSession(): Promise<string> {
  // Within-tab single-flight: return the in-flight promise if one exists.
  if (inFlightRefresh) return inFlightRefresh;

  if (!supportsWebLocks()) {
    // Fallback: within-tab single-flight only (pre-Web Locks behavior).
    // Simultaneous refreshes from different tabs may still race on unsupported
    // browsers (Safari < 16, some older mobile); doHttpRefreshWithRetry() mitigates
    // the worst-case outcome by retrying when the race is detected via tab-sync.
    const fallbackPromise = doHttpRefreshWithRetry().finally(() => {
      inFlightRefresh = null;
    });
    inFlightRefresh = fallbackPromise;
    return fallbackPromise;
  }

  // Cross-tab + within-tab single-flight via Web Locks (Chromium, Firefox, Safari 16+).
  // navigator.locks.request with exclusive mode serialises all refresh calls across tabs:
  // only one tab holds the lock at a time; the others queue up and run sequentially.
  // Sequential refreshes are safe because each queued tab sends the fresh cookie that
  // the previous lock-holder just rotated.
  const tokenAtLockRequest = useAuthStore.getState().user?.token;

  // navigator.locks.request is typed as returning Promise<any> in lib.dom.d.ts;
  // the double cast makes the Promise<any> → Promise<string> assignment safe.
  const lockPromise = (
    navigator.locks
      .request(LOCK_NAME, () => {
        // Re-evaluate: if this tab's in-memory token was updated while waiting for the lock
        // (edge case — normally prevented by the inFlightRefresh guard above), skip the
        // HTTP call and return the already-valid token.
        const tokenNow = useAuthStore.getState().user?.token;
        if (tokenNow && tokenNow !== tokenAtLockRequest) return Promise.resolve(tokenNow);

        return doHttpRefreshWithRetry();
      })
      .finally(() => {
        inFlightRefresh = null;
      }) as unknown
  ) as Promise<string>;
  inFlightRefresh = lockPromise;
  return lockPromise;
}
