import { describe, it, expect } from 'vitest';
import { createLoginSchema, createRegisterSchema } from '../index';
import type { TFunction } from 'i18next';

// Minimal stub: returns the key itself so we can inspect which validation fired
const t: TFunction = ((key: string) => key) as TFunction;

describe('createLoginSchema', () => {
  const schema = createLoginSchema(t);

  it('accepts valid email and password', () => {
    expect(schema.safeParse({ email: 'user@example.com', password: 'secret' }).success).toBe(true);
  });

  it('rejects empty email', () => {
    const result = schema.safeParse({ email: '', password: 'secret' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const fields = result.error.issues.map(i => i.path[0]);
      expect(fields).toContain('email');
    }
  });

  it('rejects invalid email format', () => {
    const result = schema.safeParse({ email: 'not-an-email', password: 'secret' });
    expect(result.success).toBe(false);
  });

  it('rejects empty password', () => {
    const result = schema.safeParse({ email: 'user@example.com', password: '' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const fields = result.error.issues.map(i => i.path[0]);
      expect(fields).toContain('password');
    }
  });
});

describe('createRegisterSchema', () => {
  const schema = createRegisterSchema(t);

  const valid = {
    nome: 'João Silva',
    email: 'joao@example.com',
    password: 'SenhaForte1',
    confirmPassword: 'SenhaForte1',
  };

  it('accepts a valid registration', () => {
    expect(schema.safeParse(valid).success).toBe(true);
  });

  it('rejects password shorter than 8 characters', () => {
    const result = schema.safeParse({ ...valid, password: 'Ab1', confirmPassword: 'Ab1' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const msgs = result.error.issues.map(i => i.message);
      expect(msgs.some(m => m.includes('passwordMin'))).toBe(true);
    }
  });

  it('rejects password longer than 72 characters', () => {
    const longPass = 'A1' + 'a'.repeat(71); // 73 chars
    const result = schema.safeParse({ ...valid, password: longPass, confirmPassword: longPass });
    expect(result.success).toBe(false);
    if (!result.success) {
      const msgs = result.error.issues.map(i => i.message);
      expect(msgs.some(m => m.includes('passwordMax'))).toBe(true);
    }
  });

  it('rejects password without uppercase letter', () => {
    const result = schema.safeParse({ ...valid, password: 'semaiuscula1', confirmPassword: 'semaiuscula1' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const msgs = result.error.issues.map(i => i.message);
      expect(msgs.some(m => m.includes('passwordUppercase'))).toBe(true);
    }
  });

  it('rejects password without digit', () => {
    const result = schema.safeParse({ ...valid, password: 'SemDigitoAqui', confirmPassword: 'SemDigitoAqui' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const msgs = result.error.issues.map(i => i.message);
      expect(msgs.some(m => m.includes('passwordNumber'))).toBe(true);
    }
  });

  it('rejects email without top-level domain (refine)', () => {
    // The schema has a .refine that requires domain with TLD >= 2 chars
    const result = schema.safeParse({ ...valid, email: 'user@nodomain' });
    expect(result.success).toBe(false);
  });

  it('rejects mismatched confirmPassword', () => {
    const result = schema.safeParse({ ...valid, confirmPassword: 'DifferentPass1' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const fields = result.error.issues.map(i => i.path[0]);
      expect(fields).toContain('confirmPassword');
    }
  });

  it('rejects name shorter than 2 characters', () => {
    const result = schema.safeParse({ ...valid, nome: 'J' });
    expect(result.success).toBe(false);
  });
});
