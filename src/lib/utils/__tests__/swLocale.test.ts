import { describe, it, expect } from 'vitest';
import { getSwLocale, SW_FALLBACKS, parsePushPayload } from '../swLocale';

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

describe('getSwLocale — subtag boundary (Issue 4)', () => {
  it.each([
    ['english', 'fr-FR', 'pt-BR'],
    ['entry', 'fr-FR', 'pt-BR'],
    ['enlish', 'fr-FR', 'pt-BR'],
  ])('payload "%s" does not match en subtag → falls through to navigator', (payload, nav, expected) => {
    expect(getSwLocale(payload, nav)).toBe(expected);
  });

  it.each([
    ['portugues', 'en-US', 'en-US'],
    ['ptx', 'en-US', 'en-US'],
  ])('payload "%s" does not match pt subtag → falls through to navigator', (payload, nav, expected) => {
    expect(getSwLocale(payload, nav)).toBe(expected);
  });

  it('payload "english" with pt navigator falls back to pt-BR', () => {
    expect(getSwLocale('english', 'pt-BR')).toBe('pt-BR');
  });
});

describe('parsePushPayload', () => {
  it('returns payload title and body when both are present', () => {
    const eventData = { json: () => ({ title: 'Hello', body: 'World', locale: 'pt-BR' }) };
    const result = parsePushPayload(eventData, 'pt-BR');
    expect(result.title).toBe('Hello');
    expect(result.body).toBe('World');
  });

  it('fills missing title from locale fallback, keeps payload body', () => {
    const eventData = { json: () => ({ body: 'Custom body', locale: 'en-US' }) };
    const result = parsePushPayload(eventData, 'pt-BR');
    expect(result.title).toBe(SW_FALLBACKS['en-US'].title);
    expect(result.body).toBe('Custom body');
  });

  it('fills missing body from locale fallback, keeps payload title', () => {
    const eventData = { json: () => ({ title: 'Custom title', locale: 'en-US' }) };
    const result = parsePushPayload(eventData, 'pt-BR');
    expect(result.title).toBe('Custom title');
    expect(result.body).toBe(SW_FALLBACKS['en-US'].body);
  });

  it('fills empty string title/body from locale fallback', () => {
    const eventData = { json: () => ({ title: '', body: '', locale: 'en-US' }) };
    const result = parsePushPayload(eventData, 'pt-BR');
    expect(result.title).toBe(SW_FALLBACKS['en-US'].title);
    expect(result.body).toBe(SW_FALLBACKS['en-US'].body);
  });

  it('uses navigator.language when payload has no locale', () => {
    const eventData = { json: () => ({ title: 'T', body: 'B' }) };
    const result = parsePushPayload(eventData, 'en-US');
    // locale undefined → falls through to navigator 'en-US' → no effect on custom title/body
    expect(result.title).toBe('T');
    expect(result.body).toBe('B');
  });

  it('uses navigator.language fallback when no payload data', () => {
    const result = parsePushPayload(null, 'en-US');
    expect(result.title).toBe(SW_FALLBACKS['en-US'].title);
    expect(result.body).toBe(SW_FALLBACKS['en-US'].body);
  });

  it('uses navigator.language fallback when payload is undefined', () => {
    const result = parsePushPayload(undefined, 'en-US');
    expect(result.title).toBe(SW_FALLBACKS['en-US'].title);
    expect(result.body).toBe(SW_FALLBACKS['en-US'].body);
  });

  it('uses pt-BR fallback when navigator is non-en on null data', () => {
    const result = parsePushPayload(null, 'fr-FR');
    expect(result.title).toBe(SW_FALLBACKS['pt-BR'].title);
    expect(result.body).toBe(SW_FALLBACKS['pt-BR'].body);
  });

  it('never throws when json() throws (malformed payload)', () => {
    const eventData = { json: () => { throw new SyntaxError('bad json'); } };
    expect(() => parsePushPayload(eventData, 'en-US')).not.toThrow();
    const result = parsePushPayload(eventData, 'en-US');
    expect(result.title).toBe(SW_FALLBACKS['en-US'].title);
  });

  it('returns default icon, tag and url when payload omits them', () => {
    const result = parsePushPayload(null, 'pt-BR');
    expect(result.icon).toBe('/icons/icon-192.png');
    expect(result.tag).toBe('agendamento');
    expect(result.url).toBe('/dashboard');
    expect(result.agendamentoId).toBeUndefined();
  });

  it('returns agendamentoId from payload.data', () => {
    const eventData = { json: () => ({ title: 'T', body: 'B', data: { agendamentoId: 42, url: '/custom' } }) };
    const result = parsePushPayload(eventData, 'pt-BR');
    expect(result.agendamentoId).toBe(42);
    expect(result.url).toBe('/custom');
  });
});
