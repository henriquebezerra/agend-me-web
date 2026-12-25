import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BottomTabBar } from '../BottomTabBar';

// ─── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockPush, mockPathname } = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockPathname: vi.fn(() => '/dashboard'),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => mockPathname(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'pt-BR' },
  }),
}));

// ─── Helpers ───────────────────────────────────────────────────────────────────

function renderBar(pathname: string) {
  mockPathname.mockReturnValue(pathname);
  return render(<BottomTabBar />);
}

// ─── Tests ─────────────────────────────────────────────────────────────────────

describe('BottomTabBar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders three tabs with translated labels', () => {
    renderBar('/dashboard');
    expect(screen.getByRole('button', { name: 'layout.tabEstablishments' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'layout.tabAppointment' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'layout.tabProfile' })).toBeInTheDocument();
  });

  it('clicking Establishments navigates to /establishments', () => {
    renderBar('/dashboard');
    fireEvent.click(screen.getByRole('button', { name: 'layout.tabEstablishments' }));
    expect(mockPush).toHaveBeenCalledWith('/establishments');
  });

  it('clicking Appointment navigates to /dashboard', () => {
    renderBar('/profile');
    fireEvent.click(screen.getByRole('button', { name: 'layout.tabAppointment' }));
    expect(mockPush).toHaveBeenCalledWith('/dashboard');
  });

  it('clicking Profile navigates to /profile', () => {
    renderBar('/dashboard');
    fireEvent.click(screen.getByRole('button', { name: 'layout.tabProfile' }));
    expect(mockPush).toHaveBeenCalledWith('/profile');
  });

  describe('aria-current state on /establishments', () => {
    it('Establishments tab is active on /establishments', () => {
      renderBar('/establishments');
      expect(screen.getByRole('button', { name: 'layout.tabEstablishments' })).toHaveAttribute('aria-current', 'page');
    });

    it('Appointment and Profile tabs are not active on /establishments', () => {
      renderBar('/establishments');
      expect(screen.getByRole('button', { name: 'layout.tabAppointment' })).not.toHaveAttribute('aria-current');
      expect(screen.getByRole('button', { name: 'layout.tabProfile' })).not.toHaveAttribute('aria-current');
    });
  });

  describe('aria-current state on /establishment/[id]', () => {
    it('Establishments tab is active on establishment detail', () => {
      renderBar('/establishment/42');
      expect(screen.getByRole('button', { name: 'layout.tabEstablishments' })).toHaveAttribute('aria-current', 'page');
    });

    it('Establishments tab is active on new-establishment page', () => {
      renderBar('/establishment/new-establishment');
      expect(screen.getByRole('button', { name: 'layout.tabEstablishments' })).toHaveAttribute('aria-current', 'page');
    });
  });

  describe('aria-current state on /dashboard', () => {
    it('Appointment tab is active on /dashboard', () => {
      renderBar('/dashboard');
      expect(screen.getByRole('button', { name: 'layout.tabAppointment' })).toHaveAttribute('aria-current', 'page');
    });

    it('Establishments and Profile tabs are not active on /dashboard', () => {
      renderBar('/dashboard');
      expect(screen.getByRole('button', { name: 'layout.tabEstablishments' })).not.toHaveAttribute('aria-current');
      expect(screen.getByRole('button', { name: 'layout.tabProfile' })).not.toHaveAttribute('aria-current');
    });
  });

  describe('aria-current state on /profile', () => {
    it('Profile tab is active on /profile', () => {
      renderBar('/profile');
      expect(screen.getByRole('button', { name: 'layout.tabProfile' })).toHaveAttribute('aria-current', 'page');
    });

    it('Establishments and Appointment tabs are not active on /profile', () => {
      renderBar('/profile');
      expect(screen.getByRole('button', { name: 'layout.tabEstablishments' })).not.toHaveAttribute('aria-current');
      expect(screen.getByRole('button', { name: 'layout.tabAppointment' })).not.toHaveAttribute('aria-current');
    });
  });
});
