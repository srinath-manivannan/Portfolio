import { describe, expect, it } from 'vitest';
import { decideRoleSync, parseRoleParam, roleParamFor } from '@/shared/state/roleParam';

describe('parseRoleParam', () => {
  it('accepts short and full names, any case', () => {
    expect(parseRoleParam('fde')).toBe('fde');
    expect(parseRoleParam('AI')).toBe('ai-engineer');
    expect(parseRoleParam('ai-engineer')).toBe('ai-engineer');
    expect(parseRoleParam(' fullstack ')).toBe('ai-fullstack');
    expect(parseRoleParam('backend')).toBe('mern');
  });

  it('rejects unknown or empty values', () => {
    expect(parseRoleParam('ceo')).toBeNull();
    expect(parseRoleParam('')).toBeNull();
    expect(parseRoleParam(null)).toBeNull();
    expect(parseRoleParam(undefined)).toBeNull();
  });

  it('round-trips every role through its URL value', () => {
    (['ai-engineer', 'ai-fullstack', 'fde', 'mern', 'frontend'] as const).forEach((role) => {
      expect(parseRoleParam(roleParamFor(role))).toBe(role);
    });
    expect(roleParamFor('all')).toBeNull();
  });
});

describe('decideRoleSync', () => {
  it('opens a pasted link in that role', () => {
    expect(decideRoleSync(null, 'fde', 'all')).toEqual({ type: 'set-state', role: 'fde' });
  });

  it('does nothing on a first load with no parameter and the default role', () => {
    expect(decideRoleSync(null, null, 'all')).toEqual({ type: 'none' });
  });

  it('writes the URL when the visitor picks a role', () => {
    expect(decideRoleSync({ url: null, active: 'all' }, null, 'mern')).toEqual({
      type: 'write-url',
      param: 'mern',
    });
  });

  it('removes the parameter when the visitor goes back to the default view', () => {
    expect(decideRoleSync({ url: 'fde', active: 'fde' }, 'fde', 'all')).toEqual({
      type: 'write-url',
      param: null,
    });
  });

  it('keeps the role in the URL after moving to a page link without it', () => {
    expect(decideRoleSync({ url: 'fde', active: 'fde' }, null, 'fde')).toEqual({
      type: 'write-url',
      param: 'fde',
    });
  });

  it('follows back/forward navigation to a different role', () => {
    expect(decideRoleSync({ url: 'fde', active: 'fde' }, 'mern', 'fde')).toEqual({
      type: 'set-state',
      role: 'mern',
    });
  });

  it('prefers the click when role and URL change in the same tick', () => {
    expect(decideRoleSync({ url: 'fde', active: 'fde' }, 'mern', 'frontend')).toEqual({
      type: 'write-url',
      param: 'frontend',
    });
  });

  it('is idle once both sides agree', () => {
    expect(decideRoleSync({ url: 'fde', active: 'fde' }, 'fde', 'fde')).toEqual({ type: 'none' });
  });
});
