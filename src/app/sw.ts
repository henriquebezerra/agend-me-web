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

serwist.addEventListeners();
