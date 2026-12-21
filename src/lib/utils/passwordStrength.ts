export type StrengthLevel = 0 | 1 | 2 | 3 | 4;

export interface PasswordCriteria {
  minLength: boolean;
  hasUppercase: boolean;
  hasNumber: boolean;
  hasLowercase: boolean;
  hasSymbol: boolean;
  isLong: boolean;
}

export interface PasswordStrengthResult {
  score: number;
  level: StrengthLevel;
  criteria: PasswordCriteria;
}

export function calculatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return {
      score: 0,
      level: 0,
      criteria: {
        minLength: false,
        hasUppercase: false,
        hasNumber: false,
        hasLowercase: false,
        hasSymbol: false,
        isLong: false,
      },
    };
  }

  const criteria: PasswordCriteria = {
    minLength: password.length >= 8,
    hasUppercase: /[A-Z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasLowercase: /[a-z]/.test(password),
    hasSymbol: /[^a-zA-Z0-9]/.test(password),
    isLong: password.length >= 12,
  };

  const score = Object.values(criteria).filter(Boolean).length;

  let level: StrengthLevel;
  if (score <= 2) level = 1;
  else if (score <= 4) level = 2;
  else if (score === 5) level = 3;
  else level = 4;

  return { score, level, criteria };
}
