import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  isStandaloneMode,
  isIOSDevice,
  isSafariIOSBrowser,
  isDismissed,
  setDismissed,
} from '../InstallPrompt';
import { STORAGE_KEYS } from '@/constants';

// ─── isStandaloneMode ────────────────────────────────────────────────────────

describe('isStandaloneMode', () => {
  it('returns false when window is undefined', () => {
    const original = globalThis.window;
    // @ts-expect-error intentional
    globalThis.window = undefined;
    expect(isStandaloneMode()).toBe(false);
    globalThis.window = original;
  });

  it('returns true when display-mode: standalone matches', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: true,
    } as MediaQueryList);
    expect(isStandaloneMode()).toBe(true);
    vi.restoreAllMocks();
  });

  it('returns false when neither standalone media query nor navigator.standalone is set', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false,
    } as MediaQueryList);
    expect(isStandaloneMode()).toBe(false);
    vi.restoreAllMocks();
  });
});

// ─── isIOSDevice ─────────────────────────────────────────────────────────────

describe('isIOSDevice', () => {
  const originalUA = navigator.userAgent;
  const originalMTP = navigator.maxTouchPoints;

  afterEach(() => {
    Object.defineProperty(navigator, 'userAgent', { value: originalUA, configurable: true });
    Object.defineProperty(navigator, 'maxTouchPoints', { value: originalMTP, configurable: true });
  });

  it('returns true for iPhone user agent', () => {
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      configurable: true,
    });
    expect(isIOSDevice()).toBe(true);
  });

  it('returns true for iPad user agent', () => {
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      configurable: true,
    });
    expect(isIOSDevice()).toBe(true);
  });

  it('returns true for iPad with Macintosh user agent and maxTouchPoints > 1', () => {
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
      configurable: true,
    });
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5, configurable: true });
    expect(isIOSDevice()).toBe(true);
  });

  it('returns false for real Mac with Macintosh user agent and maxTouchPoints = 0', () => {
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
      configurable: true,
    });
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 0, configurable: true });
    expect(isIOSDevice()).toBe(false);
  });

  it('returns false for Mac with Touch Bar (maxTouchPoints = 1)', () => {
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
      configurable: true,
    });
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 1, configurable: true });
    expect(isIOSDevice()).toBe(false);
  });

  it('returns false for Android user agent', () => {
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
      configurable: true,
    });
    expect(isIOSDevice()).toBe(false);
  });

  it('returns false for desktop Chrome user agent', () => {
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      configurable: true,
    });
    expect(isIOSDevice()).toBe(false);
  });
});

// ─── isSafariIOSBrowser ───────────────────────────────────────────────────────

describe('isSafariIOSBrowser', () => {
  const originalUA = navigator.userAgent;
  const originalMTP = navigator.maxTouchPoints;

  afterEach(() => {
    Object.defineProperty(navigator, 'userAgent', { value: originalUA, configurable: true });
    Object.defineProperty(navigator, 'maxTouchPoints', { value: originalMTP, configurable: true });
  });

  function setUA(ua: string) {
    Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true });
  }

  it('returns true for iPhone Safari', () => {
    setUA('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
    expect(isSafariIOSBrowser()).toBe(true);
  });

  it('returns true for iPad with Macintosh UA and touch (Safari)', () => {
    setUA('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15');
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5, configurable: true });
    expect(isSafariIOSBrowser()).toBe(true);
  });

  it('returns false for real Mac with Macintosh UA and no touch', () => {
    setUA('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15');
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 0, configurable: true });
    expect(isSafariIOSBrowser()).toBe(false);
  });

  it('returns false for Chrome on iOS (CriOS)', () => {
    setUA('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.6099.119 Mobile/15E148 Safari/604.1');
    expect(isSafariIOSBrowser()).toBe(false);
  });

  it('returns false for Firefox on iOS (FxiOS)', () => {
    setUA('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/120.0 Mobile/15E148 Safari/604.1');
    expect(isSafariIOSBrowser()).toBe(false);
  });

  it('returns false for Instagram in-app browser', () => {
    setUA('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 309.0.0.33.109');
    expect(isSafariIOSBrowser()).toBe(false);
  });

  it('returns false for Android (not an iOS device)', () => {
    setUA('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36');
    expect(isSafariIOSBrowser()).toBe(false);
  });
});

// ─── isDismissed / setDismissed ───────────────────────────────────────────────

describe('isDismissed / setDismissed', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns false when nothing is stored', () => {
    expect(isDismissed()).toBe(false);
  });

  it('returns true right after setDismissed is called', () => {
    setDismissed();
    expect(isDismissed()).toBe(true);
  });

  it('returns false when stored timestamp is older than 30 days', () => {
    const thirtyOneDaysAgo = Date.now() - 31 * 24 * 60 * 60 * 1000;
    localStorage.setItem(STORAGE_KEYS.INSTALL_DISMISSED, thirtyOneDaysAgo.toString());
    expect(isDismissed()).toBe(false);
  });

  it('returns true when stored timestamp is within 30 days', () => {
    const twentyNineDaysAgo = Date.now() - 29 * 24 * 60 * 60 * 1000;
    localStorage.setItem(STORAGE_KEYS.INSTALL_DISMISSED, twentyNineDaysAgo.toString());
    expect(isDismissed()).toBe(true);
  });

  it('returns false when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage unavailable');
    });
    expect(isDismissed()).toBe(false);
    vi.restoreAllMocks();
  });

  it('setDismissed silently ignores localStorage errors', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage full');
    });
    expect(() => setDismissed()).not.toThrow();
    vi.restoreAllMocks();
  });
});
