import type { RoleLensId } from '@/shared/types/portfolio.types';

/**
 * Role view in the URL (`?role=fde`), so a recruiter link opens the site already
 * tuned to the role they are hiring for.
 */

export const ROLE_PARAM = 'role';

const PARAM_TO_ROLE: Record<string, RoleLensId> = {
  all: 'all',
  ai: 'ai-engineer',
  'ai-engineer': 'ai-engineer',
  llm: 'ai-engineer',
  fullstack: 'ai-fullstack',
  'ai-fullstack': 'ai-fullstack',
  fde: 'fde',
  mern: 'mern',
  backend: 'mern',
  frontend: 'frontend',
};

const ROLE_TO_PARAM: Record<RoleLensId, string | null> = {
  all: null,
  'ai-engineer': 'ai',
  'ai-fullstack': 'fullstack',
  fde: 'fde',
  mern: 'mern',
  frontend: 'frontend',
};

export function parseRoleParam(value: string | null | undefined): RoleLensId | null {
  if (!value) return null;
  return PARAM_TO_ROLE[value.trim().toLowerCase()] ?? null;
}

/** Short value written to the URL; `null` means the default view (no parameter). */
export function roleParamFor(role: RoleLensId): string | null {
  return ROLE_TO_PARAM[role];
}

export interface RoleSyncSnapshot {
  url: RoleLensId | null;
  active: RoleLensId;
}

export type RoleSyncAction =
  | { type: 'set-state'; role: RoleLensId }
  | { type: 'write-url'; param: string | null }
  | { type: 'none' };

/**
 * Decides which side wins when the URL and the selected role disagree.
 * - A new URL value (first load, pasted link, back/forward) sets the role.
 * - A new role (chip click) or a page change that dropped the parameter rewrites the URL.
 */
export function decideRoleSync(
  prev: RoleSyncSnapshot | null,
  urlRole: RoleLensId | null,
  active: RoleLensId,
): RoleSyncAction {
  const urlChanged = prev === null || prev.url !== urlRole;
  const activeChanged = prev !== null && prev.active !== active;

  if (urlChanged && urlRole !== null && urlRole !== active && !activeChanged) {
    return { type: 'set-state', role: urlRole };
  }
  const wanted = roleParamFor(active);
  const current = urlRole === null ? null : roleParamFor(urlRole);
  if ((activeChanged || urlChanged) && wanted !== current) {
    return { type: 'write-url', param: wanted };
  }
  return { type: 'none' };
}
