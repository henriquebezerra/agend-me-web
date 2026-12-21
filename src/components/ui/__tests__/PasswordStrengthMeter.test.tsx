import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PasswordStrengthMeter } from '../PasswordStrengthMeter';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

describe('PasswordStrengthMeter', () => {
  it('renders criteria checklist for empty password (no strength bar)', () => {
    render(<PasswordStrengthMeter password="" />);
    expect(screen.getByText('passwordStrength.checkMinLength')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('renders the progressbar for a non-empty password', () => {
    render(<PasswordStrengthMeter password="abc" />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows weak label for a very short password', () => {
    render(<PasswordStrengthMeter password="a" />);
    expect(screen.getByText('passwordStrength.weak')).toBeInTheDocument();
  });

  it('shows fair label for a password with score 3–4', () => {
    // "Password1" → score 4 (minLength + upper + number + lower)
    render(<PasswordStrengthMeter password="Password1" />);
    expect(screen.getByText('passwordStrength.fair')).toBeInTheDocument();
  });

  it('shows strong label for a password with score 5', () => {
    // "Password1!" → score 5
    render(<PasswordStrengthMeter password="Password1!" />);
    expect(screen.getByText('passwordStrength.strong')).toBeInTheDocument();
  });

  it('shows excellent label for a password with score 6', () => {
    // "Password1!Long" → score 6 (all criteria)
    render(<PasswordStrengthMeter password="Password1!Long" />);
    expect(screen.getByText('passwordStrength.excellent')).toBeInTheDocument();
  });

  it('shows all three required checklist items', () => {
    render(<PasswordStrengthMeter password="abc" />);
    expect(screen.getByText('passwordStrength.checkMinLength')).toBeInTheDocument();
    expect(screen.getByText('passwordStrength.checkUppercase')).toBeInTheDocument();
    expect(screen.getByText('passwordStrength.checkNumber')).toBeInTheDocument();
  });

  it('progressbar has aria-valuenow matching the level', () => {
    render(<PasswordStrengthMeter password="Password1!" />);
    const bar = screen.getByRole('progressbar');
    // "Password1!" is level 3
    expect(bar).toHaveAttribute('aria-valuenow', '3');
  });

  it('progressbar has correct aria-valuemax', () => {
    render(<PasswordStrengthMeter password="Password1" />);
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuemax', '4');
  });

  it('label has aria-live polite', () => {
    render(<PasswordStrengthMeter password="Password1" />);
    const liveEl = screen.getByText('passwordStrength.fair');
    expect(liveEl).toHaveAttribute('aria-live', 'polite');
  });
});
