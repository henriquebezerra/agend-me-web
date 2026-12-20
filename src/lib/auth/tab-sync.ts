// Cross-tab auth coordination.
// Messages carry NO tokens — access token stays in memory, refresh token in HttpOnly cookie.

export type AuthMessageType = 'login' | 'logout' | 'refresh';

export interface AuthMessage {
  type: AuthMessageType;
  userId?: string; // identifies the user; never a token
  timestamp: number;
}

const CHANNEL_NAME = 'agendme-auth';
// localStorage key for browsers without BroadcastChannel (Safari < 15.4, etc.)
const STORAGE_FALLBACK_KEY = 'agendme_tab_auth_event';

let _channel: BroadcastChannel | null = null;
let _lastRefreshAt = 0;
const _handlers: Array<(msg: AuthMessage) => void> = [];

function hasBroadcastChannel(): boolean {
  return typeof window !== 'undefined' && 'BroadcastChannel' in window;
}

function getOrCreateChannel(): BroadcastChannel | null {
  if (!hasBroadcastChannel()) return null;
  if (!_channel) {
    _channel = new BroadcastChannel(CHANNEL_NAME);
    _channel.onmessage = (event: MessageEvent<AuthMessage>) => {
      const msg = event.data as AuthMessage;
      if (!msg?.type) return;
      if (msg.type === 'refresh') _lastRefreshAt = msg.timestamp;
      _handlers.forEach((h) => h(msg));
    };
  }
  return _channel;
}

/**
 * Broadcast an auth event to all OTHER tabs in the same browser context.
 * The sender tab does NOT receive its own message.
 */
export function broadcastAuth(type: AuthMessageType, userId?: string): void {
  if (typeof window === 'undefined') return;
  const msg: AuthMessage = { type, userId, timestamp: Date.now() };

  const ch = getOrCreateChannel();
  if (ch) {
    ch.postMessage(msg);
    return;
  }

  // Fallback: storage events fire in other tabs (not in the sender tab).
  // Uses BroadcastChannel if available; otherwise falls back to storage events.
  try {
    localStorage.setItem(STORAGE_FALLBACK_KEY, JSON.stringify(msg));
  } catch {
    // localStorage not available; cross-tab propagation disabled for this call.
  }
}

/**
 * Subscribe to auth events from other tabs.
 * Returns an unsubscribe function.
 */
export function onAuthMessage(handler: (msg: AuthMessage) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  _handlers.push(handler);

  // Ensure the channel is created so messages are received.
  getOrCreateChannel();

  // localStorage fallback listener (only needed when BroadcastChannel is unavailable).
  let storageListener: ((e: StorageEvent) => void) | null = null;
  if (!hasBroadcastChannel()) {
    storageListener = (e: StorageEvent) => {
      if (e.key !== STORAGE_FALLBACK_KEY || !e.newValue) return;
      try {
        const msg = JSON.parse(e.newValue) as AuthMessage;
        if (!msg?.type) return;
        if (msg.type === 'refresh') _lastRefreshAt = msg.timestamp;
        handler(msg);
      } catch {
        // Ignore malformed messages.
      }
    };
    window.addEventListener('storage', storageListener);
  }

  return () => {
    const idx = _handlers.indexOf(handler);
    if (idx !== -1) _handlers.splice(idx, 1);
    if (storageListener) window.removeEventListener('storage', storageListener);
  };
}

/** Millisecond timestamp of the last 'refresh' message received from another tab. */
export function getLastRefreshAt(): number {
  return _lastRefreshAt;
}

/** Reset module-level state. For test isolation only. */
export function _resetTabSyncForTest(): void {
  _handlers.length = 0;
  _lastRefreshAt = 0;
  if (_channel) {
    _channel.close();
    _channel = null;
  }
}
