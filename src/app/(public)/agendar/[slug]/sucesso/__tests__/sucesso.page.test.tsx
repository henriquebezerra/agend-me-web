import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useParams: () => ({ slug: 'salao-teste' }),
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => ({
    get: (key: string) => {
      const params: Record<string, string> = {
        token: 'tok123',
        servico: 'Corte de Cabelo',
        estabelecimento: 'Salão Teste',
        data: '2026-12-22',
        hora: '09:00',
      };
      return params[key] ?? null;
    },
  }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'pt-BR' },
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

// Stub APP_URL
vi.mock('@/constants', () => ({
  APP_URL: 'http://localhost:3000',
  STORAGE_KEYS: { BOOKING_CLIENT_INFO: 'agendme_cliente_info' },
}));

import BookingSuccessPage from '../page';

describe('BookingSuccessPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Clear clipboard mock
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it('renders title and subtitle', () => {
    render(<BookingSuccessPage />);
    expect(screen.getByText('bookingSuccess.title')).toBeInTheDocument();
    expect(screen.getByText('bookingSuccess.subtitle')).toBeInTheDocument();
  });

  it('renders service and establishment names from URL params', () => {
    render(<BookingSuccessPage />);
    expect(screen.getByText('Corte de Cabelo')).toBeInTheDocument();
    expect(screen.getByText('Salão Teste')).toBeInTheDocument();
  });

  it('renders tracking URL', () => {
    render(<BookingSuccessPage />);
    expect(screen.getByText('http://localhost:3000/acompanhar/tok123')).toBeInTheDocument();
  });

  it('copies tracking link on button click', async () => {
    render(<BookingSuccessPage />);
    const copyBtn = screen.getByText('bookingSuccess.copyLink');
    fireEvent.click(copyBtn);
    await waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        'http://localhost:3000/acompanhar/tok123',
      ),
    );
  });

  it('navigates to tracking page on view button click', () => {
    render(<BookingSuccessPage />);
    const viewBtn = screen.getByText('bookingSuccess.viewAppointment');
    fireEvent.click(viewBtn);
    expect(mockPush).toHaveBeenCalledWith('/acompanhar/tok123');
  });

  it('renders WhatsApp button', () => {
    render(<BookingSuccessPage />);
    expect(screen.getByText('bookingSuccess.sendWhatsApp')).toBeInTheDocument();
  });
});
