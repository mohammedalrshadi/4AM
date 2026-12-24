import { describe, expect, it } from 'vitest';
import { isUtmEmail, resetTokenFrom, validateForgotForm, validateLoginForm, validateNewPassword, validateRegisterForm, withoutError } from './validation.js';

describe('validateLoginForm (TC03)', () => {
  it('flags empty fields', () => expect(validateLoginForm({})).toEqual({ email: 'required', password: 'required' }));
  it('flags a badly formatted email', () => expect(validateLoginForm({ email: 'abc@', password: 'x' }).email).toBe('invalid_email'));
});

describe('FR1.1 UTM email only', () => {
  it.each([
    ['a@graduate.utm.my', true], ['Lee.KL@UTM.MY', true], ['a@gmail.com', false],
    ['a@utm.my.evil.com', false], ['a@graduate.utm.my.co', false],
  ])('%s → %s', (email, ok) => expect(isUtmEmail(email)).toBe(ok));
});

describe('FR1.6 password reset', () => {
  it('asks for a UTM email', () => {
    expect(validateForgotForm({ email: ' ' })).toEqual({ email: 'required' });
    expect(validateForgotForm({ email: 'a@gmail.com' })).toEqual({ email: 'utm_email_only' });
    expect(validateForgotForm({ email: 'a@utm.my ' })).toEqual({});
  });
  it('checks the new password and its repeat', () => {
    expect(validateNewPassword({})).toEqual({ password: 'required' });
    expect(validateNewPassword({ password: 'short', confirmPassword: 'short' })).toEqual({ password: 'password_too_short' });
    expect(validateNewPassword({ password: 'long-enough', confirmPassword: 'long-enougj' })).toEqual({ confirmPassword: 'passwords_mismatch' });
    expect(validateNewPassword({ password: 'long-enough', confirmPassword: 'long-enough' })).toEqual({});
  });
  it('reads the token from the link', () => {
    expect(resetTokenFrom('#token=abc123')).toBe('abc123');
    expect(resetTokenFrom('')).toBe('');
    expect(resetTokenFrom('#other=1')).toBe('');
  });
});

describe('validateRegisterForm', () => {
  const valid = { fullName: 'Siti', matricNo: 'a24mj3026', email: 'siti@graduate.utm.my', password: 'Password123', confirmPassword: 'Password123', acceptPrivacy: true };
  it('passes a complete form (matric case-insensitive)', () => expect(validateRegisterForm(valid)).toEqual({}));
  it('allows an empty matric number', () => expect(validateRegisterForm({ ...valid, matricNo: '' })).toEqual({}));
  it('rejects a wrong matric format, short or mismatched passwords, no privacy consent', () => {
    expect(validateRegisterForm({ ...valid, matricNo: '24MJ3026', password: 'short', confirmPassword: 'x', acceptPrivacy: false }))
      .toEqual({ matricNo: 'invalid_matric', password: 'password_too_short', confirmPassword: 'passwords_mismatch', acceptPrivacy: 'required' });
  });
  it('rejects non-UTM email', () => expect(validateRegisterForm({ ...valid, email: 'x@gmail.com' }).email).toBe('utm_email_only'));
});

it('correcting a field removes only its own error', () => {
  const errors = { email: 'utm_email_only', password: 'password_too_short', confirmPassword: 'passwords_mismatch' };
  expect(withoutError(errors, 'email')).toEqual({ password: 'password_too_short', confirmPassword: 'passwords_mismatch' });
  expect(withoutError(errors, 'password')).toEqual({ email: 'utm_email_only' });
});
