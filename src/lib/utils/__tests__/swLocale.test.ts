import { describe, it, expect } from 'vitest';
import { getSwLocale, SW_FALLBACKS } from '../swLocale';

describe('SW_FALLBACKS', () => {
  it('has pt-BR fallback strings', () => {
    expect(SW_FALLBACKS['pt-BR'].title).toBe('Novo agendamento');
    expect(SW_FALLBACKS['pt-BR'].body).toBe('Você tem um novo agendamento.');
  });

  it('has en-US fallback strings', () => {
    expect(SW_FALLBACKS['en-US'].title).toBe('New appointment');
    expect(SW_FALLBACKS['en-US'].body).toBe('You have a new appointment.');
  });
});

describe('getSwLocale — payload.locale present', () => {
  it.each([
    ['pt-BR', 'pt-BR'],
    ['pt', 'pt-BR'],
    ['pt-PT', 'pt-BR'],
    ['en-US', 'en-US'],
    ['en', 'en-US'],
    ['en-GB', 'en-US'],
  ])('payload.locale %s → %s', (payloadLocale, expected) => {
    expect(getSwLocale(payloadLocale, 'fr-FR')).toBe(expected);
  });

  it('unknown payload locale falls through to navigator.language', () => {
    expect(getSwLocale('fr-FR', 'en-US')).toBe('en-US');
    expect(getSwLocale('es', 'pt-BR')).toBe('pt-BR');
  });

  it('invalid type coerced to string without crashing', () => {
    // Payload might contain unexpected values
    expect(() => getSwLocale('123', 'en-US')).not.toThrow();
  });
});

describe('getSwLocale — no payload locale', () => {
  it('uses navigator.language when payload locale is undefined', () => {
    expect(getSwLocale(undefined, 'en-US')).toBe('en-US');
    expect(getSwLocale(undefined, 'pt-BR')).toBe('pt-BR');
  });

  it('en* navigator values map to en-US', () => {
    expect(getSwLocale(undefined, 'en-GB')).toBe('en-US');
    expect(getSwLocale(undefined, 'EN-US')).toBe('en-US');
  });

  it('non-en navigator values fall back to pt-BR', () => {
    expect(getSwLocale(undefined, 'fr-FR')).toBe('pt-BR');
    expect(getSwLocale(undefined, 'es')).toBe('pt-BR');
    expect(getSwLocale(undefined, 'de')).toBe('pt-BR');
    expect(getSwLocale(undefined, '')).toBe('pt-BR');
  });
});

describe('getSwLocale — payload body/title present check (integration)', () => {
  it('never throws even when both locale and navigator language are empty', () => {
    expect(() => getSwLocale(undefined, '')).not.toThrow();
    expect(getSwLocale(undefined, '')).toBe('pt-BR');
  });
});
