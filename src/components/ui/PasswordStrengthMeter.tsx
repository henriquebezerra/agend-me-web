'use client';

import { Check, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { calculatePasswordStrength } from '@/lib/utils/passwordStrength';

interface PasswordStrengthMeterProps {
  password: string;
}

const LEVEL_CLASSES = {
  1: { bar: 'bg-strength-weak', text: 'text-strength-weak' },
  2: { bar: 'bg-strength-fair', text: 'text-strength-fair' },
  3: { bar: 'bg-strength-strong', text: 'text-strength-strong' },
  4: { bar: 'bg-strength-excellent', text: 'text-strength-excellent' },
} as const;

const LEVEL_KEYS = ['', 'weak', 'fair', 'strong', 'excellent'] as const;

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const { t } = useTranslation();
  const { level, criteria } = calculatePasswordStrength(password);

  const requiredCriteria = [
    { key: 'minLength', label: t('passwordStrength.checkMinLength'), met: criteria.minLength },
    { key: 'hasUppercase', label: t('passwordStrength.checkUppercase'), met: criteria.hasUppercase },
    { key: 'hasNumber', label: t('passwordStrength.checkNumber'), met: criteria.hasNumber },
  ];

  const levelKey = level > 0 ? LEVEL_KEYS[level] : null;
  const levelClasses = level > 0 ? LEVEL_CLASSES[level as 1 | 2 | 3 | 4] : null;

  return (
    <div className="flex flex-col gap-2">
      {/* min-h-4 reserves the bar row height so the checklist never jumps */}
      <div className="min-h-4">
        {level > 0 && levelClasses && levelKey && (
          <div className="flex items-center gap-2">
            <div
              className="flex flex-1 gap-1"
              role="progressbar"
              aria-valuenow={level}
              aria-valuemin={0}
              aria-valuemax={4}
              aria-label={t('passwordStrength.label')}
            >
              {([1, 2, 3, 4] as const).map((seg) => (
                <div
                  key={seg}
                  className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                    seg <= level ? levelClasses.bar : 'bg-token-border'
                  }`}
                />
              ))}
            </div>
            <span
              aria-live="polite"
              aria-atomic="true"
              className={`text-xs font-medium min-w-[52px] text-right ${levelClasses.text}`}
            >
              {t(`passwordStrength.${levelKey}`)}
            </span>
          </div>
        )}
      </div>

      <ul className="flex flex-col gap-0.5">
        {requiredCriteria.map(({ key, label, met }) => (
          <li key={key} className="flex items-center gap-1.5 text-xs">
            {met
              ? <Check className="h-3 w-3 shrink-0 text-[var(--color-success)]" />
              : <X className="h-3 w-3 shrink-0 text-token-muted" />
            }
            <span className={met ? 'text-token-secondary' : 'text-token-muted'}>{label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
