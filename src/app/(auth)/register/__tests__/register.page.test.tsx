import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts ? `${key}:${JSON.stringify(opts)}` : key,
    i18n: { language: 'pt-BR' },
  }),
}));

vi.mock('@/services/usuario.service', () => ({
  default: { create: vi.fn() },
}));

vi.mock('@/constants', () => ({
  APP_NAME: 'AgendMe',
  SUPORTE_WHATSAPP: '',
}));

import RegisterPage from '../page';

describe('RegisterPage — trial banner', () => {
  it('shows trial banner title', () => {
    render(<RegisterPage />);
    expect(screen.getByText('register.trialBannerTitle')).toBeInTheDocument();
  });

  it('shows all three trial banner bullet lines', () => {
    render(<RegisterPage />);
    expect(screen.getByText('register.trialBannerLine1')).toBeInTheDocument();
    expect(screen.getByText('register.trialBannerLine2')).toBeInTheDocument();
    expect(screen.getByText('register.trialBannerLine3')).toBeInTheDocument();
  });

  it('submit button uses trial-specific text key', () => {
    render(<RegisterPage />);
    expect(screen.getByRole('button', { name: 'register.submitButtonTrial' })).toBeInTheDocument();
  });
});
