import { describe, it, expect } from 'vitest';
import { createLoginSchema, createRegisterSchema, createEstablishmentSchema, SLUG_RESERVED_WORDS, isValidEmailFormat } from '../index';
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

describe('isValidEmailFormat', () => {
  it('accepts standard email', () => {
    expect(isValidEmailFormat('user@example.com')).toBe(true);
  });

  it('accepts email with subdomain', () => {
    expect(isValidEmailFormat('user@mail.example.com')).toBe(true);
  });

  it('accepts email with + tag', () => {
    expect(isValidEmailFormat('user+tag@example.com')).toBe(true);
  });

  it('rejects email without @', () => {
    expect(isValidEmailFormat('notanemail')).toBe(false);
  });

  it('rejects email without domain', () => {
    expect(isValidEmailFormat('user@')).toBe(false);
  });

  it('rejects email without TLD', () => {
    expect(isValidEmailFormat('user@nodomain')).toBe(false);
  });

  it('rejects email with single-char TLD', () => {
    expect(isValidEmailFormat('user@domain.c')).toBe(false);
  });

  it('rejects email with spaces', () => {
    expect(isValidEmailFormat('user @example.com')).toBe(false);
  });

  it('rejects empty string', () => {
    expect(isValidEmailFormat('')).toBe(false);
  });

  it('trims before checking', () => {
    expect(isValidEmailFormat('  user@example.com  ')).toBe(true);
  });
});

describe('email validation — consistent across schemas', () => {
  const t: TFunction = ((key: string) => key) as TFunction;
  const loginSchema = createLoginSchema(t);
  const registerSchema = createRegisterSchema(t);

  const invalidEmails = [
    { label: 'no TLD', value: 'user@nodomain' },
    { label: 'no @', value: 'notanemail' },
    { label: 'with space', value: 'user @example.com' },
    { label: 'empty', value: '' },
  ];

  for (const { label, value } of invalidEmails) {
    it(`login rejects ${label}`, () => {
      expect(loginSchema.safeParse({ email: value, password: 'pass' }).success).toBe(false);
    });

    it(`register rejects ${label}`, () => {
      expect(registerSchema.safeParse({
        nome: 'Test User', email: value, password: 'Passw0rd', confirmPassword: 'Passw0rd',
      }).success).toBe(false);
    });
  }

  const validEmails = [
    { label: 'standard', value: 'user@example.com' },
    { label: 'with subdomain', value: 'user@mail.example.com' },
    { label: 'with + tag', value: 'user+tag@example.com' },
  ];

  for (const { label, value } of validEmails) {
    it(`login accepts ${label}`, () => {
      expect(loginSchema.safeParse({ email: value, password: 'pass' }).success).toBe(true);
    });

    it(`register accepts ${label}`, () => {
      expect(registerSchema.safeParse({
        nome: 'Test User', email: value, password: 'Passw0rd', confirmPassword: 'Passw0rd',
      }).success).toBe(true);
    });
  }
});

describe('createEstablishmentSchema', () => {
  const schema = createEstablishmentSchema(t);

  const valid = {
    nome: 'Salão Beleza',
    slug: 'salao-beleza',
    codigoInternacional: '+55',
    telefone: '(11) 99999-9999',
    capacidadeSimultanea: 1,
    logradouro: 'Rua das Flores',
    bairro: 'Centro',
    numero: '100',
    cidade: 'São Paulo',
    estado: 'SP',
  };

  it('accepts a valid establishment', () => {
    expect(schema.safeParse(valid).success).toBe(true);
  });

  it('trims nome and rejects after trim if too short', () => {
    const result = schema.safeParse({ ...valid, nome: '  ' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const fields = result.error.issues.map(i => i.path[0]);
      expect(fields).toContain('nome');
    }
  });

  it('trims logradouro and rejects after trim if too short', () => {
    const result = schema.safeParse({ ...valid, logradouro: '  ' });
    expect(result.success).toBe(false);
  });

  it('trims bairro and rejects after trim if too short', () => {
    const result = schema.safeParse({ ...valid, bairro: '  ' });
    expect(result.success).toBe(false);
  });

  it('trims cidade and rejects after trim if too short', () => {
    const result = schema.safeParse({ ...valid, cidade: '  ' });
    expect(result.success).toBe(false);
  });

  it('rejects slug longer than 50 characters', () => {
    const result = schema.safeParse({ ...valid, slug: 'a'.repeat(51) });
    expect(result.success).toBe(false);
    if (!result.success) {
      const msgs = result.error.issues.map(i => i.message);
      expect(msgs.some(m => m.includes('slugMax'))).toBe(true);
    }
  });

  it('accepts slug with exactly 50 characters', () => {
    expect(schema.safeParse({ ...valid, slug: 'a'.repeat(50) }).success).toBe(true);
  });

  it('rejects slug with consecutive hyphens', () => {
    const result = schema.safeParse({ ...valid, slug: 'foo--bar' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const msgs = result.error.issues.map(i => i.message);
      expect(msgs.some(m => m.includes('slugHyphens'))).toBe(true);
    }
  });

  it('rejects slug starting with hyphen', () => {
    const result = schema.safeParse({ ...valid, slug: '-foo' });
    expect(result.success).toBe(false);
  });

  it('rejects slug ending with hyphen', () => {
    const result = schema.safeParse({ ...valid, slug: 'foo-' });
    expect(result.success).toBe(false);
  });

  it('rejects all reserved words', () => {
    for (const word of SLUG_RESERVED_WORDS) {
      const result = schema.safeParse({ ...valid, slug: word });
      expect(result.success, `expected "${word}" to be rejected`).toBe(false);
      if (!result.success) {
        const msgs = result.error.issues.map(i => i.message);
        expect(msgs.some(m => m.includes('slugReserved'))).toBe(true);
      }
    }
  });

  it('rejects avatar with wrong type', () => {
    const file = new File(['data'], 'test.gif', { type: 'image/gif' });
    const result = schema.safeParse({ ...valid, avatar: file });
    expect(result.success).toBe(false);
    if (!result.success) {
      const msgs = result.error.issues.map(i => i.message);
      expect(msgs.some(m => m.includes('avatarType'))).toBe(true);
    }
  });

  it('rejects avatar larger than 5 MB', () => {
    const bigContent = new Uint8Array(5 * 1024 * 1024 + 1);
    const file = new File([bigContent], 'big.jpg', { type: 'image/jpeg' });
    const result = schema.safeParse({ ...valid, avatar: file });
    expect(result.success).toBe(false);
    if (!result.success) {
      const msgs = result.error.issues.map(i => i.message);
      expect(msgs.some(m => m.includes('avatarSize'))).toBe(true);
    }
  });

  it('accepts valid avatar (JPG, under 5 MB)', () => {
    const file = new File(['jpeg-data'], 'photo.jpg', { type: 'image/jpeg' });
    expect(schema.safeParse({ ...valid, avatar: file }).success).toBe(true);
  });

  it('accepts valid avatar (PNG)', () => {
    const file = new File(['png-data'], 'photo.png', { type: 'image/png' });
    expect(schema.safeParse({ ...valid, avatar: file }).success).toBe(true);
  });

  it('accepts valid avatar (WebP)', () => {
    const file = new File(['webp-data'], 'photo.webp', { type: 'image/webp' });
    expect(schema.safeParse({ ...valid, avatar: file }).success).toBe(true);
  });

  it('accepts missing avatar (optional)', () => {
    const { avatar: _, ...withoutAvatar } = { ...valid, avatar: undefined };
    expect(schema.safeParse(withoutAvatar).success).toBe(true);
  });

  it('accepts capacidadeSimultanea of 1 (minimum)', () => {
    expect(schema.safeParse({ ...valid, capacidadeSimultanea: 1 }).success).toBe(true);
  });

  it('accepts capacidadeSimultanea of 20 (maximum)', () => {
    expect(schema.safeParse({ ...valid, capacidadeSimultanea: 20 }).success).toBe(true);
  });

  it('rejects capacidadeSimultanea of 0', () => {
    const result = schema.safeParse({ ...valid, capacidadeSimultanea: 0 });
    expect(result.success).toBe(false);
    if (!result.success) {
      const msgs = result.error.issues.map(i => i.message);
      expect(msgs.some(m => m.includes('capacidadeMin'))).toBe(true);
    }
  });

  it('rejects capacidadeSimultanea of 21', () => {
    const result = schema.safeParse({ ...valid, capacidadeSimultanea: 21 });
    expect(result.success).toBe(false);
    if (!result.success) {
      const msgs = result.error.issues.map(i => i.message);
      expect(msgs.some(m => m.includes('capacidadeMax'))).toBe(true);
    }
  });

  it('rejects capacidadeSimultanea as non-integer', () => {
    const result = schema.safeParse({ ...valid, capacidadeSimultanea: 1.5 });
    expect(result.success).toBe(false);
    if (!result.success) {
      const msgs = result.error.issues.map(i => i.message);
      expect(msgs.some(m => m.includes('capacidadeInteger'))).toBe(true);
    }
  });
});
