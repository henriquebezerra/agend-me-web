import { ROUTES } from '@/constants';

/**
 * Returns a safe internal redirect destination from a callbackUrl.
 * Accepts only paths that start with "/" but not "//" (no open redirects).
 */
export function getSafeRedirect(callbackUrl: string | null): string {
  if (callbackUrl && callbackUrl.startsWith('/') && !callbackUrl.startsWith('//')) {
    return callbackUrl;
  }
  return ROUTES.DASHBOARD;
}
