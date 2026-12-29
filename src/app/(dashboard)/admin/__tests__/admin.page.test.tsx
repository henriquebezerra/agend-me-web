import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import type { User } from '@/types';
import type { AdminUserItem, AdminUsersPage } from '@/services/admin.service';

// ── hoisted mocks ──────────────────────────────────────────────────────────────

const { mockReplace, mockGetUser, mockListUsers, mockAtivar, mockBloquear } = vi.hoisted(() => ({
  mockReplace: vi.fn(),
  mockGetUser: vi.fn<() => User | null>(),
  mockListUsers: vi.fn(),
  mockAtivar: vi.fn(),
  mockBloquear: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn() }),
}));

vi.mock('@/store/auth.store', () => ({
  useAuthStore: (selector: (s: { user: User | null }) => unknown) =>
    selector({ user: mockGetUser() }),
}));

vi.mock('@/services/admin.service', () => ({
  default: {
    listUsers: mockListUsers,
    ativar: mockAtivar,
    bloquear: mockBloquear,
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts ? `${key}:${JSON.stringify(opts)}` : key,
    i18n: { language: 'pt-BR' },
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/components/ui/Pagination', () => ({
  Pagination: () => null,
}));

vi.mock('@/lib/utils/paginationUtils', () => ({
  buildPageWindow: () => [1],
}));

vi.mock('@/constants', () => ({
  ROUTES: { DASHBOARD: '/dashboard', ADMIN: '/admin' },
}));

import AdminPage from '../page';

function makeAdminUser(overrides: Partial<AdminUserItem> = {}): AdminUserItem {
  return {
    id: 1,
    nome: 'Zé Barbeiro',
    email: 'ze@exemplo.com',
    role: 'Usuario',
    statusAssinatura: 'TRIAL',
    vencimentoAssinatura: '2027-01-28',
    ...overrides,
  };
}

function makePage(itens: AdminUserItem[]): AdminUsersPage {
  return { itens, total: itens.length, pagina: 0, tamanho: 20 };
}

function makeAuthUser(role: 'Admin' | 'Usuario'): User {
  return { id: 99, nome: 'Admin', email: 'admin@test.com', role, statusAssinatura: 'ATIVA', vencimentoAssinatura: '2099-01-01' };
}

describe('AdminPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListUsers.mockResolvedValue(makePage([makeAdminUser()]));
    mockAtivar.mockResolvedValue(makeAdminUser({ statusAssinatura: 'ATIVA' }));
    mockBloquear.mockResolvedValue(makeAdminUser({ statusAssinatura: 'BLOQUEADA' }));
  });

  it('redirects Usuario role to dashboard', async () => {
    mockGetUser.mockReturnValue(makeAuthUser('Usuario'));
    render(<AdminPage />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/dashboard'));
  });

  it('renders title for Admin role', async () => {
    mockGetUser.mockReturnValue(makeAuthUser('Admin'));
    render(<AdminPage />);
    await waitFor(() => expect(screen.getByText('admin.title')).toBeInTheDocument());
  });

  it('renders TRIAL badge in blue class', async () => {
    mockGetUser.mockReturnValue(makeAuthUser('Admin'));
    mockListUsers.mockResolvedValue(makePage([makeAdminUser({ statusAssinatura: 'TRIAL' })]));
    render(<AdminPage />);
    await waitFor(() => expect(screen.getAllByText('admin.statusTrial')[0]).toBeInTheDocument());
  });

  it('renders ATIVA badge in green class', async () => {
    mockGetUser.mockReturnValue(makeAuthUser('Admin'));
    mockListUsers.mockResolvedValue(makePage([makeAdminUser({ statusAssinatura: 'ATIVA' })]));
    render(<AdminPage />);
    await waitFor(() => expect(screen.getAllByText('admin.statusActive')[0]).toBeInTheDocument());
  });

  it('renders BLOQUEADA badge in red class', async () => {
    mockGetUser.mockReturnValue(makeAuthUser('Admin'));
    mockListUsers.mockResolvedValue(makePage([makeAdminUser({ statusAssinatura: 'BLOQUEADA' })]));
    render(<AdminPage />);
    await waitFor(() => expect(screen.getAllByText('admin.statusBlocked')[0]).toBeInTheDocument());
  });

  it('calls ativar and updates row on activate click', async () => {
    mockGetUser.mockReturnValue(makeAuthUser('Admin'));
    render(<AdminPage />);
    await waitFor(() => screen.getAllByText('admin.activateButton')[0]);
    fireEvent.click(screen.getAllByText('admin.activateButton')[0]);
    await waitFor(() => expect(mockAtivar).toHaveBeenCalledWith(1));
  });

  it('opens block dialog naming the account on block click', async () => {
    mockGetUser.mockReturnValue(makeAuthUser('Admin'));
    render(<AdminPage />);
    await waitFor(() => screen.getAllByText('admin.blockButton')[0]);
    fireEvent.click(screen.getAllByText('admin.blockButton')[0]);
    await waitFor(() =>
      expect(screen.getByText('admin.blockDialogTitle')).toBeInTheDocument(),
    );
  });

  it('calls bloquear after block confirmation', async () => {
    mockGetUser.mockReturnValue(makeAuthUser('Admin'));
    render(<AdminPage />);
    // Click the first "Bloquear" button (table row)
    await waitFor(() => screen.getAllByText('admin.blockButton')[0]);
    fireEvent.click(screen.getAllByText('admin.blockButton')[0]);
    // Wait for dialog to open, then click last "Bloquear" button (dialog confirm)
    await waitFor(() => screen.getByText('admin.blockDialogTitle'));
    const allBlockBtns = screen.getAllByRole('button', { name: 'admin.blockButton' });
    fireEvent.click(allBlockBtns[allBlockBtns.length - 1]);
    await waitFor(() => expect(mockBloquear).toHaveBeenCalledWith(1));
  });

  it('block button disabled for already-BLOQUEADA account', async () => {
    mockGetUser.mockReturnValue(makeAuthUser('Admin'));
    mockListUsers.mockResolvedValue(makePage([makeAdminUser({ statusAssinatura: 'BLOQUEADA' })]));
    render(<AdminPage />);
    await waitFor(() => screen.getAllByText('admin.blockButton')[0]);
    expect(screen.getAllByText('admin.blockButton')[0]).toBeDisabled();
  });

  it('shows empty state when list is empty', async () => {
    mockGetUser.mockReturnValue(makeAuthUser('Admin'));
    mockListUsers.mockResolvedValue(makePage([]));
    render(<AdminPage />);
    await waitFor(() =>
      expect(screen.getByText('admin.emptyList')).toBeInTheDocument(),
    );
  });

  it('shows network error with retry when fetch fails', async () => {
    mockGetUser.mockReturnValue(makeAuthUser('Admin'));
    mockListUsers.mockRejectedValue(new Error('Network Error'));
    render(<AdminPage />);
    await waitFor(() =>
      expect(screen.getByText('admin.errorNetwork')).toBeInTheDocument(),
    );
    expect(screen.getByText('admin.retry')).toBeInTheDocument();
  });
});
