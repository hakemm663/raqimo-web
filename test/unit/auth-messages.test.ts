import { describe, expect, it } from 'vitest';
import { authMessage, cleanPhone, isUnconfirmed, latinDigits } from '../../src/lib/authMessages';
import { BUSINESS_TYPES } from '../../src/features/verticals/registry';
import { firstAction, type OnboardingStep } from '../../src/features/onboarding/onboardingModel';

const F: [string, string] = ['fallback', 'احتياطي'];
describe('sign-in and sign-up messages', () => {
  it('never shows an Arabic reader the English text of the auth server', () => {
    for (const e of [{ code: 'invalid_credentials' }, { message: 'Invalid login credentials' }, { message: 'User already registered' }, { code: 'otp_expired' }, { message: 'Failed to fetch' }, { status: 429 }, { message: 'weird new error' }])
      expect(authMessage(e, true, F)).not.toMatch(/[A-Za-z]/);
  });
  it('an email that is taken says what to do', () => {
    expect(authMessage({ code: 'user_already_exists' }, false, F)).toMatch(/Sign in/);
    expect(authMessage({ message: 'something else' }, false, F)).toBe('fallback');
  });
  it('knows an account that waits for its confirmation', () => {
    expect(isUnconfirmed({ code: 'email_not_confirmed' })).toBe(true);
    expect(isUnconfirmed({ code: 'invalid_credentials' })).toBe(false);
  });
});
describe('numbers typed on an Arabic keyboard', () => {
  it('become plain digits', () => { expect(latinDigits('٠١٢ ۳۴')).toBe('012 34'); });
  it('phones: cleaned, optional, and refused when incomplete', () => {
    expect(cleanPhone('٠١٠ ١٢٣٤-٥٦٧٨')).toBe('01012345678');
    expect(cleanPhone('+20 (10) 1234 5678')).toBe('+201012345678');
    expect(cleanPhone('  ')).toBe('');
    expect(cleanPhone('0101')).toBeNull();
    expect(cleanPhone('call me')).toBeNull();
  });
});
describe('the first thing to do', () => {
  const steps = (status: Record<string, OnboardingStep['status']>): OnboardingStep[] =>
    ['first_product', 'first_customer', 'first_invoice', 'first_order', 'first_proposal'].map((key) => ({ key, labelEn: key, labelAr: key, required: true, module: null, status: status[key] ?? 'pending' }));
  it('a shop adds a product, then takes an order', () => {
    expect(firstAction('retail', steps({}))?.key).toBe('first_product');
    expect(firstAction('retail', steps({ first_product: 'completed' }))?.key).toBe('first_order');
    expect(firstAction('retail', steps({ first_order: 'completed' }))).toBeNull();
  });
  it('every business type gets a way to its first invoice or order', () => {
    for (const type of BUSINESS_TYPES) expect(['first_product', 'first_invoice'], type).toContain(firstAction(type, steps({}))?.key);
  });
  it('a service business bills right away', () => {
    expect(firstAction('freelancer', steps({}))?.key).toBe('first_invoice');
    expect(firstAction('agency', steps({ first_invoice: 'completed' }))).toBeNull();
    expect(firstAction('other', steps({ first_invoice: 'skipped' }))?.key).toBe('first_proposal');
  });
});
