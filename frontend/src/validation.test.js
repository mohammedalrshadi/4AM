import { describe, expect, it } from 'vitest';
import { validateLoginForm, validateRegisterForm } from './validation.js';

describe('validateLoginForm (TC03)', () => {
  it('flags empty fields', () => {
    expect(validateLoginForm({})).toEqual({ email: 'Email is required', password: 'Password is required' });
  });
  it('flags a badly formatted email', () => {
    expect(validateLoginForm({ email: 'abc@', password: 'x' }).email).toBe('Enter a valid email address');
  });
  it('passes valid input', () => {
    expect(validateLoginForm({ email: 'a@graduate.utm.my', password: 'secret' })).toEqual({});
  });
});

describe('validateRegisterForm', () => {
  const valid = {
    fullName: 'Siti', matricOrStaffNo: 'A24MJ0001', email: 'siti@graduate.utm.my',
    password: 'Password123', confirmPassword: 'Password123',
  };
  it('passes a complete form', () => expect(validateRegisterForm(valid)).toEqual({}));
  it('requires 8+ character passwords that match', () => {
    const errors = validateRegisterForm({ ...valid, password: 'short', confirmPassword: 'other' });
    expect(errors.password).toMatch(/at least 8/);
    expect(errors.confirmPassword).toBe('Passwords do not match');
  });
  it('requires name and matric or staff number', () => {
    const errors = validateRegisterForm({ ...valid, fullName: ' ', matricOrStaffNo: '' });
    expect(Object.keys(errors).sort()).toEqual(['fullName', 'matricOrStaffNo']);
  });
});
