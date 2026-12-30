import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import type { Establishment } from '@/types/establishment';

// ── hoisted mocks ──────────────────────────────────────────────────────────────

const { mockGetById, mockCreate, mockUpdate, mockCheckSlug, mockUploadAvatar,
        mockGetHorarios, mockGetUser, mockSearchParams } = vi.hoisted(() => ({
  mockGetById: vi.fn(),
  mockCreate: vi.fn(),
  mockUpdate: vi.fn(),
  mockCheckSlug: vi.fn(),
  mockUploadAvatar: vi.fn(),
  mockGetHorarios: vi.fn(),
  mockGetUser: vi.fn(),
  mockSearchParams: vi.fn(),
}));

vi.mock('@/services/establishment.service', () => ({
  default: {
    getById: mockGetById,
    create: mockCreate,
    update: mockUpdate,
    checkSlug: mockCheckSlug,
    uploadAvatar: mockUploadAvatar,
    delete: vi.fn(),
  },
}));

vi.mock('@/services/businessHours.service', () => ({
  default: { getByEstabelecimento: mockGetHorarios, save: vi.fn(), update: vi.fn() },
}));

vi.mock('@/services/push.service', () => ({
  getExistingSubscription: vi.fn().mockResolvedValue(null),
  registerEstablishments: vi.fn(),
  hashEndpoint: vi.fn(),
  updateMarkerLocales: vi.fn(),
  normalizePushLocale: vi.fn().mockReturnValue('pt-BR'),
}));

vi.mock('@/store/auth.store', () => ({
  useAuthStore: (selector: (s: { user: ReturnType<typeof mockGetUser> }) => unknown) =>
    selector({ user: mockGetUser() }),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => mockSearchParams(),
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

// Static import — compiled once before any test runs, so the first test does not pay the
// transformation cost and cannot time out in full-suite runs (unlike dynamic imports).
import Page from '../page';

// ── helpers ───────────────────────────────────────────────────────────────────

function makeSearchParams(entries: Record<string, string>) {
  const p = new URLSearchParams(entries);
  return {
    get: (k: string) => p.get(k),
    toString: () => p.toString(),
  };
}

function makeEstablishment(overrides: Partial<Establishment> = {}): Establishment {
  return {
    id: 42,
    nome: 'Salão Teste',
    slug: 'salao-teste',
    star: 0,
    endereco: { rua: 'Rua A', bairro: 'Bairro B', numero: 10, cidade: 'Cidade', estado: 'PE' },
    codigoInternacional: '+55',
    telefone: '81988887777',
    capacidadeSimultanea: 3,
    ...overrides,
  };
}

function makeUser(statusAssinatura: 'TRIAL' | 'ATIVA' | 'BLOQUEADA' = 'ATIVA') {
  return { id: 1, nome: 'User', email: 'u@t.com', role: 'Usuario' as const, statusAssinatura };
}

// Queries the capacity input unambiguously via aria-label
function getCapacityInput() {
  return screen.getByLabelText('establishment.capacidadeLabel') as HTMLInputElement;
}

// ── tests ─────────────────────────────────────────────────────────────────────

// Explicit cleanup guards against RTL auto-cleanup not running when a test
// times out and leaves a rendered component in the DOM (which would cause the
// next test to find duplicate elements).
afterEach(cleanup);

describe('Capacity stepper — create mode', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams.mockReturnValue(makeSearchParams({}));
    mockGetUser.mockReturnValue(makeUser());
    mockCheckSlug.mockResolvedValue({ available: true });
    mockCreate.mockResolvedValue(makeEstablishment({ id: 1 }));
    mockGetHorarios.mockResolvedValue([]);
  });

  it('renders with initial value 1 and minus button disabled', async () => {
    render(<Page />);

    await waitFor(() => {
      const input = getCapacityInput();
      expect(Number(input.value)).toBe(1);
    });

    const decBtn = screen.getByRole('button', {
      name: 'establishment.capacidadeDecrementAriaLabel',
    });
    expect(decBtn).toBeDisabled();
  });

  it('plus button increments value and disables at 20', async () => {
    render(<Page />);

    const incBtn = await screen.findByRole('button', {
      name: 'establishment.capacidadeIncrementAriaLabel',
    });

    // Click 19 times to reach 20
    for (let i = 0; i < 19; i++) {
      fireEvent.click(incBtn);
    }

    await waitFor(() => {
      expect(Number(getCapacityInput().value)).toBe(20);
    });
    expect(incBtn).toBeDisabled();
  });

  it('minus button re-enables after incrementing past 1', async () => {
    render(<Page />);

    const incBtn = await screen.findByRole('button', {
      name: 'establishment.capacidadeIncrementAriaLabel',
    });
    const decBtn = screen.getByRole('button', {
      name: 'establishment.capacidadeDecrementAriaLabel',
    });

    fireEvent.click(incBtn);
    await waitFor(() => expect(decBtn).not.toBeDisabled());
  });
});

describe('Capacity stepper — edit mode', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams.mockReturnValue(makeSearchParams({ id: '42', tab: 'dados' }));
    mockGetUser.mockReturnValue(makeUser());
    mockCheckSlug.mockResolvedValue({ available: true });
    mockGetHorarios.mockResolvedValue([]);
  });

  it('loads the saved capacidadeSimultanea value from API', async () => {
    mockGetById.mockResolvedValue(makeEstablishment({ capacidadeSimultanea: 5 }));
    render(<Page />);

    await waitFor(() => {
      expect(Number(getCapacityInput().value)).toBe(5);
    });
  });

  it('shows no reduction warning when value equals saved value', async () => {
    mockGetById.mockResolvedValue(makeEstablishment({ capacidadeSimultanea: 3 }));
    render(<Page />);

    await waitFor(() => expect(Number(getCapacityInput().value)).toBe(3));

    expect(
      screen.queryByText(/establishment\.capacidadeReductionWarning/),
    ).not.toBeInTheDocument();
  });

  it('shows reduction warning when value drops below saved value', async () => {
    mockGetById.mockResolvedValue(makeEstablishment({ capacidadeSimultanea: 3 }));
    render(<Page />);

    await waitFor(() => expect(Number(getCapacityInput().value)).toBe(3));

    const decBtn = screen.getByRole('button', {
      name: 'establishment.capacidadeDecrementAriaLabel',
    });
    fireEvent.click(decBtn);

    await waitFor(() => {
      expect(
        screen.getByText(
          'establishment.capacidadeReductionWarning:{"from":3,"to":2}',
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText('establishment.capacidadeReductionDetail'),
      ).toBeInTheDocument();
    });
  });

  it('hides reduction warning when value returns to or above saved value', async () => {
    mockGetById.mockResolvedValue(makeEstablishment({ capacidadeSimultanea: 3 }));
    render(<Page />);

    await waitFor(() => expect(Number(getCapacityInput().value)).toBe(3));

    const decBtn = screen.getByRole('button', {
      name: 'establishment.capacidadeDecrementAriaLabel',
    });
    const incBtn = screen.getByRole('button', {
      name: 'establishment.capacidadeIncrementAriaLabel',
    });

    fireEvent.click(decBtn); // → 2 (shows warning)
    await waitFor(() =>
      expect(screen.getByText(/establishment\.capacidadeReductionWarning/)).toBeInTheDocument(),
    );

    fireEvent.click(incBtn); // → 3 (hides warning)
    await waitFor(() =>
      expect(
        screen.queryByText(/establishment\.capacidadeReductionWarning/),
      ).not.toBeInTheDocument(),
    );
  });

  it('increase above saved value does not show reduction warning', async () => {
    mockGetById.mockResolvedValue(makeEstablishment({ capacidadeSimultanea: 3 }));
    render(<Page />);

    await waitFor(() => expect(Number(getCapacityInput().value)).toBe(3));

    const incBtn = screen.getByRole('button', {
      name: 'establishment.capacidadeIncrementAriaLabel',
    });
    fireEvent.click(incBtn); // → 4

    await waitFor(() => expect(Number(getCapacityInput().value)).toBe(4));

    expect(
      screen.queryByText(/establishment\.capacidadeReductionWarning/),
    ).not.toBeInTheDocument();
  });
});

describe('Capacity stepper — full-width layout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams.mockReturnValue(makeSearchParams({}));
    mockGetUser.mockReturnValue(makeUser());
    mockCheckSlug.mockResolvedValue({ available: true });
    mockGetHorarios.mockResolvedValue([]);
  });

  it('stepper container has w-full class (fills card width)', async () => {
    render(<Page />);

    const input = await screen.findByRole('spinbutton', {
      name: 'establishment.capacidadeLabel',
    });
    // The input's direct parent is the full-width segmented container
    const container = input.parentElement!;
    expect(container.className).toContain('w-full');
  });

  it('minus button is left sibling of input inside shared container', async () => {
    render(<Page />);

    const input = await screen.findByRole('spinbutton', {
      name: 'establishment.capacidadeLabel',
    });
    const decBtn = screen.getByRole('button', {
      name: 'establishment.capacidadeDecrementAriaLabel',
    });
    const incBtn = screen.getByRole('button', {
      name: 'establishment.capacidadeIncrementAriaLabel',
    });

    // All three share the same parent (segmented container)
    expect(input.parentElement).toBe(decBtn.parentElement);
    expect(input.parentElement).toBe(incBtn.parentElement);
  });
});

describe('Capacity stepper — validation errors', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams.mockReturnValue(makeSearchParams({}));
    mockGetUser.mockReturnValue(makeUser());
    mockCheckSlug.mockResolvedValue({ available: true });
    mockCreate.mockResolvedValue(makeEstablishment({ id: 1 }));
    mockGetHorarios.mockResolvedValue([]);
  });

  async function submitForm() {
    const submitBtn = screen.getByRole('button', {
      name: 'establishment.submitButton',
    });
    fireEvent.click(submitBtn);
  }

  it('shows min error and does not call create when capacity is 0', async () => {
    render(<Page />);

    const input = await screen.findByRole('spinbutton', {
      name: 'establishment.capacidadeLabel',
    });
    fireEvent.change(input, { target: { value: '0', valueAsNumber: 0 } });
    await submitForm();

    await waitFor(() => {
      expect(screen.getByText('validation.capacidadeMin')).toBeInTheDocument();
    });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('shows max error and does not call create when capacity is 21', async () => {
    render(<Page />);

    const input = await screen.findByRole('spinbutton', {
      name: 'establishment.capacidadeLabel',
    });
    fireEvent.change(input, { target: { value: '21', valueAsNumber: 21 } });
    await submitForm();

    await waitFor(() => {
      expect(screen.getByText('validation.capacidadeMax')).toBeInTheDocument();
    });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('shows integer error and does not call create when capacity is empty', async () => {
    render(<Page />);

    const input = await screen.findByRole('spinbutton', {
      name: 'establishment.capacidadeLabel',
    });
    fireEvent.change(input, { target: { value: '', valueAsNumber: NaN } });
    await submitForm();

    await waitFor(() => {
      expect(screen.getByText('validation.capacidadeInteger')).toBeInTheDocument();
    });
    expect(mockCreate).not.toHaveBeenCalled();
  });
});

describe('Capacity stepper — help text keys', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetHorarios.mockResolvedValue([]);
    mockGetUser.mockReturnValue(makeUser());
  });

  it('renders create hint key in create mode', async () => {
    mockSearchParams.mockReturnValue(makeSearchParams({}));
    render(<Page />);

    await screen.findByRole('spinbutton', { name: 'establishment.capacidadeLabel' });
    expect(screen.getByText('establishment.capacidadeHintCreate')).toBeInTheDocument();
  });

  it('renders edit hint key in edit mode', async () => {
    mockSearchParams.mockReturnValue(makeSearchParams({ id: '42', tab: 'dados' }));
    mockGetById.mockResolvedValue(makeEstablishment());
    render(<Page />);

    await waitFor(() => expect(Number(getCapacityInput().value)).toBe(3));
    expect(screen.getByText('establishment.capacidadeHintEdit')).toBeInTheDocument();
  });
});

describe('Capacity stepper — read-only (BLOQUEADA)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetHorarios.mockResolvedValue([]);
  });

  it('disables capacity input when account is BLOQUEADA', async () => {
    mockSearchParams.mockReturnValue(makeSearchParams({}));
    mockGetUser.mockReturnValue(makeUser('BLOQUEADA'));
    render(<Page />);

    // Input should be rendered; value set by effect may take a render cycle
    await waitFor(() => {
      expect(getCapacityInput()).toBeDisabled();
    });
  });

  it('disables stepper buttons when account is BLOQUEADA', async () => {
    mockSearchParams.mockReturnValue(makeSearchParams({}));
    mockGetUser.mockReturnValue(makeUser('BLOQUEADA'));
    render(<Page />);

    const incBtn = await screen.findByRole('button', {
      name: 'establishment.capacidadeIncrementAriaLabel',
    });
    expect(incBtn).toBeDisabled();
  });
});
