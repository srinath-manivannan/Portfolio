import { parseRoleParam, ROLE_PARAM } from '@/shared/state/roleParam';
import type { RoleLensId } from '@/shared/types/portfolio.types';

/**
 * The role view a page address asks for (`?role=fde`), or null when it asks for none.
 *
 * Read once, before the first render, so a role link opens straight in that view instead of
 * showing the general view for a moment first. The owner area has no role views.
 */
export function roleFromAddress(location: Pick<Location, 'pathname' | 'search'>): RoleLensId | null {
  if (location.pathname.startsWith('/admin')) return null;
  return parseRoleParam(new URLSearchParams(location.search).get(ROLE_PARAM));
}
