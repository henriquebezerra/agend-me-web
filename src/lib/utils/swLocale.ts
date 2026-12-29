export type SwLocale = 'pt-BR' | 'en-US';

export const SW_FALLBACKS: Record<SwLocale, { title: string; body: string }> = {
  'pt-BR': { title: 'Novo agendamento', body: 'Você tem um novo agendamento.' },
  'en-US': { title: 'New appointment', body: 'You have a new appointment.' },
};

function normalizeTag(raw: string): string {
  return String(raw).toLowerCase().replace('_', '-');
}

function matchesLocalePrefix(lower: string, prefix: 'en' | 'pt'): boolean {
  return lower === prefix || lower.startsWith(`${prefix}-`);
}

/**
 * Decides the locale for SW fallback strings without importing i18next or React.
 * Priority: payload.locale → navigator.language → 'pt-BR'.
 * Only exact tag 'en'/'pt' or subtags 'en-*'/'pt-*' are recognized.
 * Unknown payload locale falls through to navigator.language (spec decision).
 */
export function getSwLocale(
  payloadLocale: string | undefined,
  navigatorLanguage: string,
): SwLocale {
  if (payloadLocale !== undefined && payloadLocale !== null) {
    const lower = normalizeTag(payloadLocale);
    if (matchesLocalePrefix(lower, 'en')) return 'en-US';
    if (matchesLocalePrefix(lower, 'pt')) return 'pt-BR';
  }
  const navLower = normalizeTag(navigatorLanguage);
  if (matchesLocalePrefix(navLower, 'en')) return 'en-US';
  return 'pt-BR';
}

/**
 * Parses a push event's data into notification parameters.
 * Uses navigator.language-based fallback when payload is absent or malformed.
 * Never throws.
 */
export function parsePushPayload(
  eventData: { json(): unknown } | null | undefined,
  navigatorLanguage: string,
): {
  title: string;
  body: string;
  icon: string;
  tag: string;
  url: string;
  agendamentoId: number | undefined;
} {
  const navLocale = getSwLocale(undefined, navigatorLanguage);
  const fallback = SW_FALLBACKS[navLocale];

  let title = fallback.title;
  let body = fallback.body;
  let icon = '/icons/icon-192.png';
  let tag = 'agendamento';
  let url = '/dashboard';
  let agendamentoId: number | undefined;

  try {
    if (eventData) {
      const payload = eventData.json() as {
        title?: string;
        body?: string;
        locale?: string;
        icon?: string;
        tag?: string;
        url?: string;
        tipo?: string;
        data?: { url?: string; agendamentoId?: number };
      };

      const swLocale = getSwLocale(payload.locale, navigatorLanguage);
      const localeFallback = SW_FALLBACKS[swLocale];

      title =
        typeof payload.title === 'string' && payload.title.length > 0
          ? payload.title
          : localeFallback.title;
      body =
        typeof payload.body === 'string' && payload.body.length > 0
          ? payload.body
          : localeFallback.body;
      icon = payload.icon ?? icon;
      tag = payload.tag ?? tag;
      url = payload.data?.url ?? payload.url ?? url;
      agendamentoId = payload.data?.agendamentoId;
    }
  } catch {
    // Payload malformed — use navigator-based fallback already set
  }

  return { title, body, icon, tag, url, agendamentoId };
}
