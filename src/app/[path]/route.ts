import { createSerwistRoute } from '@serwist/turbopack';
import path from 'path';

// Serves the compiled service worker at /sw.js (and /sw.js.map) via a static
// Next.js Route Handler. dynamicParams:false means only the declared params are
// served; all other dynamic segments fall through to their own routes or 404.
// The Service-Worker-Allowed: / header (set by the route handler) allows the SW
// to control the full scope even though it is served from a path segment.
const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    // TypeScript source for the service worker.
    swSrc: path.join(process.cwd(), 'src/app/sw.ts'),

    // Scan the project root for assets to precache.
    globDirectory: process.cwd(),

    // Only precache content-hashed static assets; never precache API responses,
    // HTML pages (authenticated or public), RSC payloads, or tokens.
    globPatterns: [
      '.next/static/**/*.js',
      '.next/static/**/*.css',
      'public/icons/**/*.png',
    ],

    // The /offline page is pre-cached so the SW can serve it when navigation fails.
    additionalPrecacheEntries: [{ url: '/offline', revision: null }],

    maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,

    nextConfig: {
      distDir: '.next',
      assetPrefix: '',
      basePath: '',
    },

    // Injection point for the precache manifest (replaced by esbuild define).
    injectionPoint: 'self.__SW_MANIFEST',

    // Use esbuild-wasm; native esbuild >=0.25 is not installed (vite pins 0.21).
    cwd: process.cwd(),
    useNativeEsbuild: false,
    rebuildOnChange: process.env.NODE_ENV !== 'production',
  });

export { dynamic, dynamicParams, revalidate, generateStaticParams, GET };
