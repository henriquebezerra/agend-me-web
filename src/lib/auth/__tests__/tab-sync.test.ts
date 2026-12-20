import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  broadcastAuth,
  onAuthMessage,
  getLastRefreshAt,
  _resetTabSyncForTest,
} from '../tab-sync';
import type { AuthMessage } from '../tab-sync';

// Helper: cast the channel mock so TypeScript accepts onmessage assignment.
type MockChannel = {
  postMessage: ReturnType<typeof vi.fn>;
  close: ReturnType<typeof vi.fn>;
  onmessage: ((e: { data: AuthMessage }) => void) | null;
};

describe('tab-sync — BroadcastChannel path', () => {
  let mockChannel: MockChannel;

  beforeEach(() => {
    _resetTabSyncForTest();
    mockChannel = { postMessage: vi.fn(), close: vi.fn(), onmessage: null };
    vi.stubGlobal('BroadcastChannel', vi.fn(() => mockChannel));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('broadcastAuth posts a message with correct type and userId', () => {
    broadcastAuth('login', '42');
    expect(mockChannel.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'login', userId: '42' }),
    );
  });

  it('broadcastAuth omits userId when not provided', () => {
    broadcastAuth('logout');
    expect(mockChannel.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'logout', userId: undefined }),
    );
  });

  it('message includes a timestamp', () => {
    const before = Date.now();
    broadcastAuth('refresh', '1');
    const after = Date.now();
    const msg: AuthMessage = mockChannel.postMessage.mock.calls[0][0];
    expect(msg.timestamp).toBeGreaterThanOrEqual(before);
    expect(msg.timestamp).toBeLessThanOrEqual(after);
  });

  it('onAuthMessage handler is called when channel receives a message', () => {
    const handler = vi.fn();
    onAuthMessage(handler);
    const msg: AuthMessage = { type: 'logout', timestamp: Date.now() };
    mockChannel.onmessage!({ data: msg });
    expect(handler).toHaveBeenCalledWith(msg);
  });

  it('multiple handlers all receive the message', () => {
    const h1 = vi.fn();
    const h2 = vi.fn();
    onAuthMessage(h1);
    onAuthMessage(h2);
    const msg: AuthMessage = { type: 'login', userId: '5', timestamp: Date.now() };
    mockChannel.onmessage!({ data: msg });
    expect(h1).toHaveBeenCalledWith(msg);
    expect(h2).toHaveBeenCalledWith(msg);
  });

  it('unsubscribe removes only the specific handler', () => {
    const h1 = vi.fn();
    const h2 = vi.fn();
    const unsub = onAuthMessage(h1);
    onAuthMessage(h2);
    unsub();
    const msg: AuthMessage = { type: 'logout', timestamp: Date.now() };
    mockChannel.onmessage!({ data: msg });
    expect(h1).not.toHaveBeenCalled();
    expect(h2).toHaveBeenCalledWith(msg);
  });

  it('updates lastRefreshAt when a refresh message is received', () => {
    onAuthMessage(() => {});
    const ts = Date.now();
    const msg: AuthMessage = { type: 'refresh', userId: '5', timestamp: ts };
    mockChannel.onmessage!({ data: msg });
    expect(getLastRefreshAt()).toBe(ts);
  });

  it('does not update lastRefreshAt for login or logout messages', () => {
    onAuthMessage(() => {});
    const msg: AuthMessage = { type: 'login', userId: '5', timestamp: Date.now() };
    mockChannel.onmessage!({ data: msg });
    expect(getLastRefreshAt()).toBe(0);
  });
});

describe('tab-sync — localStorage fallback', () => {
  beforeEach(() => {
    _resetTabSyncForTest();
    // Remove BroadcastChannel to force the fallback path.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (globalThis as any).BroadcastChannel;
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('broadcastAuth writes to localStorage when BroadcastChannel is unavailable', () => {
    broadcastAuth('logout');
    const raw = localStorage.getItem('agendme_tab_auth_event');
    expect(raw).not.toBeNull();
    const msg = JSON.parse(raw!) as AuthMessage;
    expect(msg.type).toBe('logout');
  });

  it('onAuthMessage calls handler on storage event from another tab', () => {
    const handler = vi.fn();
    onAuthMessage(handler);
    const msg: AuthMessage = { type: 'login', userId: '7', timestamp: Date.now() };
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'agendme_tab_auth_event', newValue: JSON.stringify(msg) }),
    );
    expect(handler).toHaveBeenCalledWith(msg);
  });

  it('ignores storage events for unrelated keys', () => {
    const handler = vi.fn();
    onAuthMessage(handler);
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: 'some-other-key',
        newValue: JSON.stringify({ type: 'logout', timestamp: Date.now() }),
      }),
    );
    expect(handler).not.toHaveBeenCalled();
  });

  it('ignores storage events with no newValue (e.g. removeItem)', () => {
    const handler = vi.fn();
    onAuthMessage(handler);
    window.dispatchEvent(new StorageEvent('storage', { key: 'agendme_tab_auth_event', newValue: null }));
    expect(handler).not.toHaveBeenCalled();
  });

  it('unsubscribe removes the storage event listener', () => {
    const handler = vi.fn();
    const unsubscribe = onAuthMessage(handler);
    unsubscribe();
    const msg: AuthMessage = { type: 'logout', timestamp: Date.now() };
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'agendme_tab_auth_event', newValue: JSON.stringify(msg) }),
    );
    expect(handler).not.toHaveBeenCalled();
  });

  it('updates lastRefreshAt on refresh message received via storage event', () => {
    onAuthMessage(() => {});
    const ts = Date.now();
    const msg: AuthMessage = { type: 'refresh', timestamp: ts };
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'agendme_tab_auth_event', newValue: JSON.stringify(msg) }),
    );
    expect(getLastRefreshAt()).toBe(ts);
  });
});
