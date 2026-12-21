import { describe, it, expect } from 'vitest';
import { calculatePasswordStrength } from '../passwordStrength';

describe('calculatePasswordStrength', () => {
  describe('empty password', () => {
    it('returns level 0', () => {
      expect(calculatePasswordStrength('').level).toBe(0);
    });

    it('returns score 0 and all criteria false', () => {
      const { score, criteria } = calculatePasswordStrength('');
      expect(score).toBe(0);
      expect(criteria.minLength).toBe(false);
      expect(criteria.hasUppercase).toBe(false);
      expect(criteria.hasNumber).toBe(false);
      expect(criteria.hasLowercase).toBe(false);
      expect(criteria.hasSymbol).toBe(false);
      expect(criteria.isLong).toBe(false);
    });
  });

  describe('criteria detection', () => {
    it('detects minLength (>= 8 chars)', () => {
      expect(calculatePasswordStrength('1234567').criteria.minLength).toBe(false);
      expect(calculatePasswordStrength('12345678').criteria.minLength).toBe(true);
    });

    it('detects uppercase letter', () => {
      expect(calculatePasswordStrength('abcdef').criteria.hasUppercase).toBe(false);
      expect(calculatePasswordStrength('Abcdef').criteria.hasUppercase).toBe(true);
    });

    it('detects number', () => {
      expect(calculatePasswordStrength('abcdef').criteria.hasNumber).toBe(false);
      expect(calculatePasswordStrength('abcde1').criteria.hasNumber).toBe(true);
    });

    it('detects lowercase letter', () => {
      expect(calculatePasswordStrength('ABCDEF').criteria.hasLowercase).toBe(false);
      expect(calculatePasswordStrength('ABCDEf').criteria.hasLowercase).toBe(true);
    });

    it('detects symbol', () => {
      expect(calculatePasswordStrength('Abcde12').criteria.hasSymbol).toBe(false);
      expect(calculatePasswordStrength('Abcde1!').criteria.hasSymbol).toBe(true);
    });

    it('detects isLong (>= 12 chars)', () => {
      expect(calculatePasswordStrength('Abcde1!!!').criteria.isLong).toBe(false);
      expect(calculatePasswordStrength('Abcde1!!!xyz').criteria.isLong).toBe(true);
    });
  });

  describe('level mapping', () => {
    it('returns level 1 (weak) for score <= 2', () => {
      // only lowercase + symbol = score 2
      const { level } = calculatePasswordStrength('abc!');
      expect(level).toBe(1);
    });

    it('returns level 2 (fair) for score 3–4', () => {
      // "Password1" = minLength + uppercase + number + lowercase = score 4
      const { level, score } = calculatePasswordStrength('Password1');
      expect(score).toBe(4);
      expect(level).toBe(2);
    });

    it('returns level 3 (strong) for score 5', () => {
      // "Password1!" = minLength + uppercase + number + lowercase + symbol = score 5
      const { level, score } = calculatePasswordStrength('Password1!');
      expect(score).toBe(5);
      expect(level).toBe(3);
    });

    it('returns level 4 (excellent) for score 6', () => {
      // "Password1!Long" = all 6 criteria
      const { level, score } = calculatePasswordStrength('Password1!Long');
      expect(score).toBe(6);
      expect(level).toBe(4);
    });

    it('minimum schema-valid password gets level >= 2', () => {
      // 8+ chars, uppercase, number — the schema minimum
      const { level } = calculatePasswordStrength('Passw0rd');
      expect(level).toBeGreaterThanOrEqual(2);
    });
  });
});
