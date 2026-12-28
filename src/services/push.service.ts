import { NOTIFICATIONS_BASE_URL, STORAGE_KEYS } from '@/constants';
import { useAuthStore } from '@/store/auth.store';
import { refreshSession } from '@/lib/api/refresh-session';
import { isIOSDevice, isStandaloneMode } from '@/components/pwa/InstallPrompt';

export type PushSupport = 'supported' | 'ios-needs-install' | 'unsupported';
export type PushLocale = 'pt-BR' | 'en-US';

export interface SubscriptionData {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  userAgent?: string;
}

interface PushMarker {
  version: 2;
  userId: string;
  endpointHash: string;
  localeByEstablishmentId: Record<string, PushLocale>;
}

const SW_READY_TIMEOUT_MS = 3000;
const MS_REQUEST_TIMEOUT_MS = 10_000;
const DISMISS_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

// ─── Pure helpers ─────────────────────────────────────────────────────────────

export function getPushSupport(): PushSupport {
  if (typeof window === 'undefined') return 'unsupported';

  if (isIOSDevice() && !isStandaloneMode()) {
    return 'ios-needs-install';
  }

  if (
    !('serviceWorker' in navigator) ||
    !navigator.serviceWorker ||
    !('PushManager' in window) ||
    !('Notification' in window)
  ) {
    return 'unsupported';
  }

  return 'supported';
}

/**
 * Normalizes any BCP-47 tag to the two supported push locales.
 * Only exact tag 'en'/'pt' or subtags 'en-*'/'pt-*' are recognized.
 * Falls back to 'pt-BR' for unrecognized values.
 */
export function normalizePushLocale(languageTag: string): PushLocale {
  const lower = String(languageTag).toLowerCase().replace('_', '-');
  if (lower === 'en' || lower.startsWith('en-')) return 'en-US';
  if (lower === 'pt' || lower.startsWith('pt-')) return 'pt-BR';
  return 'pt-BR';
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function hashEndpoint(endpoint: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(endpoint);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ─── LocalStorage markers ──────────────────────────────────────────────────────

function isValidMarkerV2(parsed: Record<string, unknown>): boolean {
  if (typeof parsed['userId'] !== 'string' || typeof parsed['endpointHash'] !== 'string') return false;
  const locale = parsed['localeByEstablishmentId'];
  if (typeof locale !== 'object' || locale === null || Array.isArray(locale)) return false;
  for (const val of Object.values(locale as Record<string, unknown>)) {
    if (val !== 'pt-BR' && val !== 'en-US') return false;
  }
  return true;
}

function readMarker(): PushMarker | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PUSH_REGISTERED);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed !== 'object' || !parsed) return null;

    if (parsed['version'] === 2) {
      if (!isValidMarkerV2(parsed)) return null; // Corrupted — treat as absent, re-sync will recover
      return parsed as unknown as PushMarker;
    }

    // v1 migration: { userId, endpointHash, registeredIds[] } — treat locale as unknown
    if (typeof parsed['userId'] === 'string' && typeof parsed['endpointHash'] === 'string') {
      return {
        version: 2,
        userId: parsed['userId'],
        endpointHash: parsed['endpointHash'],
        localeByEstablishmentId: {},
      };
    }

    return null;
  } catch {
    return null;
  }
}

export function writeMarker(marker: PushMarker): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PUSH_REGISTERED, JSON.stringify(marker));
  } catch {
    // ignore storage errors
  }
}

export function clearMarker(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.PUSH_REGISTERED);
  } catch {
    // ignore storage errors
  }
}

/**
 * Returns establishment IDs that need locale sync:
 * those absent from the marker or confirmed with a different locale.
 */
export function getIdsNeedingSync(
  userId: string,
  endpointHash: string,
  allIds: number[],
  currentLocale: PushLocale,
): number[] {
  const marker = readMarker();
  if (!marker || marker.userId !== userId || marker.endpointHash !== endpointHash) {
    return allIds;
  }
  return allIds.filter((id) => marker.localeByEstablishmentId[String(id)] !== currentLocale);
}

/**
 * Merges confirmed locales into the stored marker without overwriting
 * establishments whose sync is not part of this call.
 */
export function updateMarkerLocales(
  userId: string,
  endpointHash: string,
  confirmedLocale: Record<number, PushLocale>,
): void {
  const existing = readMarker();
  const baseLocales: Record<string, PushLocale> =
    existing?.userId === userId && existing?.endpointHash === endpointHash
      ? { ...existing.localeByEstablishmentId }
      : {};

  for (const [id, locale] of Object.entries(confirmedLocale)) {
    baseLocales[id] = locale;
  }

  writeMarker({ version: 2, userId, endpointHash, localeByEstablishmentId: baseLocales });
}

// ─── Dismiss helpers ───────────────────────────────────────────────────────────

export function isPushDismissed(): boolean {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.PUSH_DISMISSED);
    if (!val) return false;
    return Date.now() - parseInt(val, 10) < DISMISS_DURATION_MS;
  } catch {
    return false;
  }
}

export function setPushDismissed(): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PUSH_DISMISSED, Date.now().toString());
  } catch {
    // ignore storage errors
  }
}

export function clearPushDismissed(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.PUSH_DISMISSED);
  } catch {
    // ignore storage errors
  }
}

// ─── MS HTTP client ────────────────────────────────────────────────────────────

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return useAuthStore.getState().user?.token ?? null;
}

async function msRequest(
  method: string,
  path: string,
  body?: unknown,
  retry = true,
): Promise<Response> {
  const token = getToken();
  const res = await fetch(`${NOTIFICATIONS_BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(MS_REQUEST_TIMEOUT_MS),
  });

  if (res.status === 401 && retry) {
    try {
      await refreshSession();
    } catch {
      return res;
    }
    return msRequest(method, path, body, false);
  }

  return res;
}

// ─── VAPID ────────────────────────────────────────────────────────────────────

export async function fetchVapidPublicKey(): Promise<string> {
  const res = await fetch(`${NOTIFICATIONS_BASE_URL}/push/vapid-public-key`, {
    signal: AbortSignal.timeout(MS_REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Failed to fetch VAPID key: ${res.status}`);
  const data = (await res.json()) as { publicKey: string };
  return data.publicKey;
}

// ─── Subscription management ───────────────────────────────────────────────────

export async function getExistingSubscription(): Promise<PushSubscription | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;

  try {
    const registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), SW_READY_TIMEOUT_MS)),
    ]);

    if (!registration) return null;
    return await (registration as ServiceWorkerRegistration).pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeDevice(): Promise<SubscriptionData> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('permission-denied');
  }

  const publicKey = await fetchVapidPublicKey();
  const applicationServerKey = urlBase64ToUint8Array(publicKey);

  const registration = await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey.buffer as ArrayBuffer,
    });
  }

  const json = subscription.toJSON() as {
    endpoint: string;
    keys?: { p256dh?: string; auth?: string };
  };

  if (!json.keys?.p256dh || !json.keys?.auth) {
    throw new Error('subscription-missing-keys');
  }

  return {
    endpoint: json.endpoint,
    keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
    userAgent: navigator.userAgent,
  };
}

export async function registerEstablishments(
  subscription: SubscriptionData,
  establishmentIds: number[],
  locale: PushLocale,
): Promise<{ registered: number[]; failed: number[]; confirmedLocale: Record<number, PushLocale> }> {
  const registered: number[] = [];
  const failed: number[] = [];
  const confirmedLocale: Record<number, PushLocale> = {};

  for (const id of establishmentIds) {
    try {
      const res = await msRequest('POST', '/push/subscriptions', {
        estabelecimentoId: id,
        subscription: {
          endpoint: subscription.endpoint,
          keys: subscription.keys,
          userAgent: subscription.userAgent,
          locale,
        },
      });

      if (res.status === 200 || res.status === 201) {
        registered.push(id);
        try {
          const body = (await res.json()) as { locale?: string };
          if (body.locale === locale) {
            confirmedLocale[id] = locale;
          }
        } catch {
          // Empty body or non-JSON — locale sync pending
        }
      } else {
        failed.push(id);
      }
    } catch {
      failed.push(id);
    }
  }

  return { registered, failed, confirmedLocale };
}

export async function unregisterDevice(endpoint: string): Promise<void> {
  const res = await msRequest('DELETE', '/push/subscriptions', { endpoint });
  if (res.status !== 204 && !res.ok) {
    throw new Error(`Unregister failed: ${res.status}`);
  }
}
