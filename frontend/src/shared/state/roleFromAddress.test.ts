import { describe, expect, it } from 'vitest';
import { roleFromAddress } from '@/shared/state/roleFromAddress';

describe('roleFromAddress', () => {
  it('reads the role a link asks for, on any public page', () => {
    expect(roleFromAddress({ pathname: '/', search: '?role=fde' })).toBe('fde');
    expect(roleFromAddress({ pathname: '/systems', search: '?x=1&role=mern' })).toBe('mern');
  });

  it('understands the short and the long names of a role', () => {
    expect(roleFromAddress({ pathname: '/', search: '?role=ai' })).toBe('ai-engineer');
    expect(roleFromAddress({ pathname: '/', search: '?role=llm' })).toBe('ai-engineer');
    expect(roleFromAddress({ pathname: '/', search: '?role=FullStack' })).toBe('ai-fullstack');
  });

  it('is null when the address names no role or one that does not exist', () => {
    expect(roleFromAddress({ pathname: '/', search: '' })).toBeNull();
    expect(roleFromAddress({ pathname: '/', search: '?role=' })).toBeNull();
    expect(roleFromAddress({ pathname: '/', search: '?role=astronaut' })).toBeNull();
    expect(roleFromAddress({ pathname: '/', search: '?roles=fde' })).toBeNull();
  });

  it('is null in the owner area, which has no role views', () => {
    expect(roleFromAddress({ pathname: '/admin/login', search: '?role=fde' })).toBeNull();
    expect(roleFromAddress({ pathname: '/admin/dashboard', search: '?role=fde' })).toBeNull();
  });
});
