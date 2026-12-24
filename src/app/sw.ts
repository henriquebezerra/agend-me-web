/// <reference lib="webworker" />
/**
 * Service worker source — compiled by @serwist/turbopack at build time.
 *
 * Cache rules (see CLAUDE.md):
 *  - ALL navigation requests: NetworkOnly (never cache HTML/RSC)
 *  - Static images/fonts from same origin: CacheFirst (safe)
 *  - Offline fallback: /offline (pre-cached via additionalPrecacheEntries)
 *  - Precache: _next/static/** and /icons/** (content-hashed assets only)
 *
 * NOT cached under any circumstances:
 *  - API requests (cross-origin origin)
 *  - Non-GET methods
 *  - Authenticated route responses (/dashboard, /profile, /establishment/**)
 *  - Booking pages (/agendar/**)
 *  - Auth pages (/login, /register, /esqueci-senha, /redefinir-senha)
 *  - RSC payloads (?_rsc=) or URLs with tokens (?token=)
 */

import { Serwist, CacheFirst, NetworkOnly, ExpirationPlugin } from 'serwist';
import type { PrecacheEntry, SerwistGlobalConfig } from 'serwist';

declare const self: ServiceWorkerGlobalScope & SerwistGlobalConfig & {
  __SW_MANIFEST: Array<PrecacheEntry | string>;
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: false,
  runtimeCaching: [
    // All navigation — always go to the network.
    // If offline, return the pre-cached /offline page.
    {
      matcher: ({ request }) => request.mode === 'navigate',
      handler: new NetworkOnly({
        plugins: [
          {
            handlerDidError: async () =>
              caches.match('/offline', { ignoreSearch: true }),
          },
        ],
      }),
    },
    // Static icons and web fonts served from the same origin.
    // Restricts to /icons/** (never catches dynamic avatars or /_next/image).
    {
      matcher: ({ request, url }) =>
        (request.destination === 'image' && url.pathname.startsWith('/icons/')) ||
        request.destination === 'font',
      handler: new CacheFirst({
        cacheName: 'static-resources',
        plugins: [
          new ExpirationPlugin({
            maxEntries: 64,
            maxAgeSeconds: 30 * 24 * 60 * 60,
          }),
        ],
      }),
    },
  ],
});

// ─── Push notification handler ───────────────────────────────────────────────

self.addEventListener('push', (event: PushEvent) => {
  let title = 'Novo agendamento';
  let body = 'Você tem um novo agendamento.';
  let icon = '/icons/icon-192.png';
  let tag = 'agendamento';
  let url = '/dashboard';
  let agendamentoId: number | undefined;

  try {
    if (event.data) {
      const payload = event.data.json() as {
        title?: string;
        body?: string;
        icon?: string;
        tag?: string;
        url?: string;
        data?: { url?: string; agendamentoId?: number };
      };
      title = payload.title ?? title;
      body = payload.body ?? body;
      icon = payload.icon ?? icon;
      tag = payload.tag ?? tag;
      url = payload.data?.url ?? payload.url ?? url;
      agendamentoId = payload.data?.agendamentoId;
    }
  } catch {
    // Payload malformed — use defaults
  }

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon,
      tag,
      data: { url, agendamentoId },
    }),
  );
});

// ─── Notification click handler ──────────────────────────────────────────────

self.addEventListener('notificationclick', (event: NotificationEvent) => {
  event.notification.close();

  const rawUrl: string =
    (event.notification.data as { url?: string } | null)?.url ?? '/dashboard';

  // Only navigate to same-origin URLs
  let targetUrl: string;
  try {
    const parsed = new URL(rawUrl, self.location.origin);
    targetUrl =
      parsed.origin === self.location.origin
        ? parsed.href
        : `${self.location.origin}/dashboard`;
  } catch {
    targetUrl = `${self.location.origin}/dashboard`;
  }

  event.waitUntil(
    (self.clients as Clients)
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if ('focus' in client) {
            (client as WindowClient).navigate(targetUrl);
            return client.focus();
          }
        }
        if ('openWindow' in self.clients) {
          return (self.clients as Clients).openWindow(targetUrl);
        }
      }),
  );
});

serwist.addEventListeners();

// ─── Push notification handler ────────────────────────────────────────────────

self.addEventListener('push', (event: PushEvent) => {
  let title = 'Novo agendamento';
  let body = 'Você tem um novo agendamento.';
  let icon = '/icons/icon-192.png';
  let tag = 'agendamento';
  let url = '/dashboard';
  let agendamentoId: number | undefined;

  try {
    if (event.data) {
      const payload = event.data.json() as {
        title?: string;
        body?: string;
        icon?: string;
        tag?: string;
        url?: string;
        data?: { url?: string; agendamentoId?: number };
      };
      title = payload.title ?? title;
      body = payload.body ?? body;
      icon = payload.icon ?? icon;
      tag = payload.tag ?? tag;
      url = payload.data?.url ?? payload.url ?? url;
      agendamentoId = payload.data?.agendamentoId;
    }
  } catch {
    // Payload malformed — use defaults, never throw
  }

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon,
      tag,
      data: { url, agendamentoId },
    }),
  );
});

// ─── Notification click handler ───────────────────────────────────────────────

self.addEventListener('notificationclick', (event: NotificationEvent) => {
  event.notification.close();

  const rawUrl: string =
    (event.notification.data as { url?: string } | null)?.url ?? '/dashboard';

  // Only navigate to same-origin URLs — never follow payload to a foreign origin
  let targetUrl: string;
  try {
    const parsed = new URL(rawUrl, self.location.origin);
    targetUrl =
      parsed.origin === self.location.origin
        ? parsed.href
        : `${self.location.origin}/dashboard`;
  } catch {
    targetUrl = `${self.location.origin}/dashboard`;
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if ('navigate' in client) {
            (client as WindowClient).navigate(targetUrl);
            return client.focus();
          }
        }
        return self.clients.openWindow(targetUrl);
      }),
  );
});
