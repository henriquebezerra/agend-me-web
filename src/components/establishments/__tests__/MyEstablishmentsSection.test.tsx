import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import { MyEstablishmentsSection } from '../MyEstablishmentsSection';
import type { Establishment } from '@/types/establishment';

// ─── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockPush, mockGetMyEstablishments } = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockGetMyEstablishments: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => '/',
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'pt-BR' },
  }),
}));

vi.mock('@/services/establishment.service', () => ({
  default: { getMyEstablishments: mockGetMyEstablishments },
}));

// Mock heavy UI components that bring in next/link and other deps
vi.mock('@/components/ui/EstablishmentCard', () => ({
  EstablishmentCard: ({ establishment, onDelete }: { establishment: Establishment; onDelete?: () => void }) => (
    <div data-testid={`establishment-card-${establishment.id}`}>
      <span>{establishment.nome}</span>
      <button onClick={onDelete}>delete-{establishment.id}</button>
    </div>
  ),
}));

vi.mock('@/components/ui/EmptyState', () => ({
  EmptyState: ({ title, subtitle }: { title: string; subtitle: string }) => (
    <div data-testid="empty-state">
      <span>{title}</span>
      <span>{subtitle}</span>
    </div>
  ),
}));

vi.mock('@/components/ui/Button', () => ({
  Button: ({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) => (
    <button onClick={onClick}>{children}</button>
  ),
}));

// ─── Fixtures ──────────────────────────────────────────────────────────────────

const makeAddress = () => ({ rua: '', bairro: '', numero: 1, cidade: '', estado: '' });

const establishments: Establishment[] = [
  { id: 1, nome: 'Barbearia Alpha', star: 0, endereco: makeAddress(), capacidadeSimultanea: 1 },
  { id: 2, nome: 'Salão Beta', star: 0, endereco: makeAddress(), capacidadeSimultanea: 1 },
];

// ─── Tests ─────────────────────────────────────────────────────────────────────

describe('MyEstablishmentsSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders establishment cards after loading', async () => {
    mockGetMyEstablishments.mockResolvedValue(establishments);
    render(<MyEstablishmentsSection />);

    await waitFor(() => {
      expect(screen.getByTestId('establishment-card-1')).toBeInTheDocument();
      expect(screen.getByTestId('establishment-card-2')).toBeInTheDocument();
    });
    expect(screen.getByText('Barbearia Alpha')).toBeInTheDocument();
    expect(screen.getByText('Salão Beta')).toBeInTheDocument();
  });

  it('shows empty state when there are no establishments', async () => {
    mockGetMyEstablishments.mockResolvedValue([]);
    render(<MyEstablishmentsSection />);

    await waitFor(() => {
      expect(screen.getByTestId('empty-state')).toBeInTheDocument();
    });
    expect(screen.getByText('profile.emptyEstablishmentsTitle')).toBeInTheDocument();
  });

  it('shows error message when service fails', async () => {
    mockGetMyEstablishments.mockRejectedValue(new Error('Falha de rede'));
    render(<MyEstablishmentsSection />);

    await waitFor(() => {
      expect(screen.getByText('Falha de rede')).toBeInTheDocument();
    });
  });

  it('removes establishment from list after deletion', async () => {
    mockGetMyEstablishments.mockResolvedValue(establishments);
    render(<MyEstablishmentsSection />);

    await waitFor(() => {
      expect(screen.getByTestId('establishment-card-1')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('delete-1'));

    expect(screen.queryByTestId('establishment-card-1')).not.toBeInTheDocument();
    expect(screen.getByTestId('establishment-card-2')).toBeInTheDocument();
  });

  it('add button navigates to new establishment route', async () => {
    mockGetMyEstablishments.mockResolvedValue([]);
    render(<MyEstablishmentsSection />);

    // The add button is rendered regardless of loading/error/empty state
    await waitFor(() => {
      expect(screen.getByTestId('empty-state')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('profile.addEstablishment'));
    expect(mockPush).toHaveBeenCalledWith('/establishment/new-establishment');
  });
});
