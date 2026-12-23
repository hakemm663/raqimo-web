import { describe, it, expect } from 'vitest';
import { describeError, scrub } from '../../src/lib/errorReporting';

describe('client error reports', () => {
  it('carry no personal data, tokens or query strings', () => {
    const out = scrub('Failed for salma@shop.com +201024353182 at /app/invoices?token=abc eyJhbGciOi.eyJzdWIi.sig 00000000-0000-4000-8000-000000000001');
    for (const secret of ['salma', '2010', 'token=abc', 'eyJ', '00000000-']) expect(out).not.toContain(secret);
  });
  it('cut the share token out of a public invoice path', () => {
    expect(describeError(new Error('boom'), 'render', '/i/0123456789abcdef0123456789abcdef0123')?.path).toBe('/i/[token]');
  });
  it('ignore noise the app cannot fix', () => {
    expect(describeError(new Error('ResizeObserver loop limit exceeded'), 'window', '/app')).toBeNull();
    expect(describeError('Script error.', 'window', '/app')).toBeNull();
  });
});
