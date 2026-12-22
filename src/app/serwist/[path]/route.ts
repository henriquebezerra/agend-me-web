import { createSerwistRoute } from '@serwist/turbopack';
import { execSync } from 'child_process';
import path from 'path';

// Derive a per-build revision so the /offline precache entry is invalidated
// when the page changes between deployments.
let revision: string;
try {
  revision = execSync('git rev-parse HEAD', { stdio: ['pipe', 'pipe', 'pipe'] })
    .toString()
    .trim();
} catch {
  revision = Date.now().toString();
}

// Serves the compiled service worker at /serwist/sw.js (and /serwist/sw.js.map).
// Placed under /serwist/ to avoid shadowing single-segment app routes such as
// /login, /offline, and /manifest.webmanifest.
// The Service-Worker-Allowed: / response header (added by createSerwistRoute)
// grants the SW scope over the full origin even though the script is served from
// a sub-path.
// dynamicParams: false — only the two params from generateStaticParams are served.
export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    swSrc: path.join(process.cwd(), 'src/app/sw.ts'),

    globDirectory: process.cwd(),

    // Precache only content-hashed static assets.
    // Never include HTML pages, RSC payloads, auth routes, API responses or tokens.
    globPatterns: [
      '.next/static/**/*.js',
      '.next/static/**/*.css',
      'public/icons/**/*.png',
    ],

    // /offline is pre-cached so the SW can serve it when navigation fails offline.
    // revision ties this entry to the current build so stale pages are evicted.
    additionalPrecacheEntries: [{ url: '/offline', revision }],

    maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,

    nextConfig: {
      distDir: '.next',
      assetPrefix: '',
      basePath: '',
    },

    injectionPoint: 'self.__SW_MANIFEST',

    cwd: process.cwd(),
    // esbuild-wasm is used instead of native esbuild because vite 5.x pins
    // esbuild to ^0.21.3 (< 0.22.0), while @serwist/turbopack requires >= 0.25.0.
    // Installing native esbuild@^0.25.0 would cause npm to nest a second copy
    // inside vite's node_modules; esbuild-wasm avoids that conflict entirely.
    // See CLAUDE.md → PWA — Service Worker for details.
    useNativeEsbuild: false,
    rebuildOnChange: process.env.NODE_ENV !== 'production',
  });
