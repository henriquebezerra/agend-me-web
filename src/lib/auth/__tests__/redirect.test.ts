import { describe, it, expect } from 'vitest';
import { getSafeRedirect } from '../redirect';

describe('getSafeRedirect', () => {
  it('returns the callbackUrl when it is a valid internal path', () => {
    expect(getSafeRedirect('/profile')).toBe('/profile');
    expect(getSafeRedirect('/dashboard/settings')).toBe('/dashboard/settings');
  });

  it('returns /dashboard when callbackUrl is null', () => {
    expect(getSafeRedirect(null)).toBe('/dashboard');
  });

  it('returns /dashboard when callbackUrl is an empty string', () => {
    expect(getSafeRedirect('')).toBe('/dashboard');
  });

  it('rejects external URL starting with https:// and falls back to /dashboard', () => {
    expect(getSafeRedirect('https://example.com')).toBe('/dashboard');
  });

  it('rejects external URL starting with http:// and falls back to /dashboard', () => {
    expect(getSafeRedirect('http://example.com')).toBe('/dashboard');
  });

  it('rejects protocol-relative URL starting with // and falls back to /dashboard', () => {
    expect(getSafeRedirect('//example.com')).toBe('/dashboard');
  });

  it('rejects URL starting with // even with an internal-looking path and falls back to /dashboard', () => {
    expect(getSafeRedirect('//example.com/profile')).toBe('/dashboard');
  });
});
