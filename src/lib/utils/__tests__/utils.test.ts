import { describe, it, expect } from 'vitest';
import { normalizeTimeValue } from '../index';

describe('normalizeTimeValue', () => {
  it('returns null for null input', () => {
    expect(normalizeTimeValue(null)).toBeNull();
  });

  it('returns null for undefined input', () => {
    expect(normalizeTimeValue(undefined)).toBeNull();
  });

  it('strips seconds from HH:MM:SS format', () => {
    expect(normalizeTimeValue('08:00:00')).toBe('08:00');
    expect(normalizeTimeValue('23:59:59')).toBe('23:59');
    expect(normalizeTimeValue('00:00:00')).toBe('00:00');
  });

  it('normalizes HHMM to HH:MM', () => {
    expect(normalizeTimeValue('0800')).toBe('08:00');
    expect(normalizeTimeValue('1430')).toBe('14:30');
    expect(normalizeTimeValue('0000')).toBe('00:00');
  });

  it('pads single-digit hour to two digits', () => {
    expect(normalizeTimeValue('8:00')).toBe('08:00');
    expect(normalizeTimeValue('9:30')).toBe('09:30');
  });

  it('leaves already-normalized HH:MM values unchanged', () => {
    expect(normalizeTimeValue('08:00')).toBe('08:00');
    expect(normalizeTimeValue('14:30')).toBe('14:30');
    expect(normalizeTimeValue('00:00')).toBe('00:00');
  });
});
