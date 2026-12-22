import { describe, it, expect } from 'vitest';
import manifest from '../manifest';

describe('Web App Manifest', () => {
  const m = manifest();

  it('has non-empty name and short_name', () => {
    expect(m.name).toBeTruthy();
    expect(m.short_name).toBeTruthy();
  });

  it('uses standalone display mode', () => {
    expect(m.display).toBe('standalone');
  });

  it('starts at /dashboard', () => {
    expect(m.start_url).toBe('/dashboard');
  });

  it('scopes the full origin', () => {
    expect(m.scope).toBe('/');
  });

  it('has teal theme and background color', () => {
    expect(m.theme_color).toBe('#268596');
    expect(m.background_color).toBe('#268596');
  });

  it('declares pt-BR language', () => {
    expect(m.lang).toBe('pt-BR');
  });

  it('has exactly three icons', () => {
    expect(m.icons).toHaveLength(3);
  });

  it('has a 192×192 any-purpose icon', () => {
    const icon = m.icons?.find((i) => i.sizes === '192x192' && i.purpose === 'any');
    expect(icon).toBeDefined();
    expect(icon?.src).toMatch(/\/icons\//);
    expect(icon?.type).toBe('image/png');
  });

  it('has a 512×512 any-purpose icon', () => {
    const icon = m.icons?.find((i) => i.sizes === '512x512' && i.purpose === 'any');
    expect(icon).toBeDefined();
    expect(icon?.src).toMatch(/\/icons\//);
  });

  it('has a 512×512 maskable icon', () => {
    const icon = m.icons?.find((i) => i.sizes === '512x512' && i.purpose === 'maskable');
    expect(icon).toBeDefined();
    expect(icon?.src).toMatch(/maskable/);
  });
});
