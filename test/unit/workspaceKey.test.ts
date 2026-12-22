import { describe, it, expect } from 'vitest';
import { nextWorkspaceIdentity } from '../../src/os/workspaceKey';

describe('nextWorkspaceIdentity', () => {
  it('keeps the key when the business id first resolves after sign-in', () => {
    const a = nextWorkspaceIdentity(null, 'u1', null);
    const b = nextWorkspaceIdentity(a, 'u1', 'b1');
    expect(b.key).toBe(a.key);
    expect(b.biz).toBe('b1');
  });

  it('remounts on a real switch to another business', () => {
    const a = nextWorkspaceIdentity(nextWorkspaceIdentity(null, 'u1', null), 'u1', 'b1');
    const b = nextWorkspaceIdentity(a, 'u1', 'b2');
    expect(b.key).not.toBe(a.key);
    expect(b.key).toContain('b2');
  });

  it('remounts for a different user, even on the same business, and on sign-out', () => {
    const a = nextWorkspaceIdentity(null, 'u1', 'b1');
    expect(nextWorkspaceIdentity(a, 'u2', 'b1').key).not.toBe(a.key);
    expect(nextWorkspaceIdentity(a, null, null).key).not.toBe(a.key);
  });

  it('keeps the key while the business is briefly unset (e.g. during a refetch)', () => {
    const a = nextWorkspaceIdentity(null, 'u1', 'b1');
    expect(nextWorkspaceIdentity(a, 'u1', null)).toBe(a);
  });
});
