export type SwLocale = 'pt-BR' | 'en-US';

export const SW_FALLBACKS: Record<SwLocale, { title: string; body: string }> = {
  'pt-BR': { title: 'Novo agendamento', body: 'Você tem um novo agendamento.' },
  'en-US': { title: 'New appointment', body: 'You have a new appointment.' },
};

/**
 * Decides the locale for SW fallback strings without importing i18next or React.
 * Priority: payload.locale → navigator.language → 'pt-BR'.
 */
export function getSwLocale(
  payloadLocale: string | undefined,
  navigatorLanguage: string,
): SwLocale {
  if (payloadLocale !== undefined && payloadLocale !== null) {
    const lower = String(payloadLocale).toLowerCase().replace('_', '-');
    if (lower.startsWith('en')) return 'en-US';
    if (lower.startsWith('pt')) return 'pt-BR';
  }
  if (navigatorLanguage.toLowerCase().startsWith('en')) return 'en-US';
  return 'pt-BR';
}
