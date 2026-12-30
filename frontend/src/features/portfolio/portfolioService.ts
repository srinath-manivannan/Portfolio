import { API_ENDPOINTS } from '@/shared/api/endpoints';
import { queuedGet, setBackendAvailable } from '@/shared/api/httpClient';
import {
  FALLBACK_EXPERIENCES,
  FALLBACK_POSTURE,
  FALLBACK_PROFILE,
  FALLBACK_PROJECTS,
  FALLBACK_REPOS,
  FALLBACK_SKILLS,
} from '@/shared/api/fallbackData';
import type {
  ExperienceItem,
  GithubRepoItem,
  ProfileBundle,
  ProjectItem,
  SecurityPosture,
  SkillGroup,
} from '@/shared/types/portfolio.types';

/** Shape of `GET /portfolio/snapshot`: every section the first screen needs, in one reply. */
export interface SnapshotPayload {
  profile: ProfileBundle;
  experiences: ExperienceItem[];
  projects: ProjectItem[];
  repos: GithubRepoItem[];
  skills: SkillGroup[];
  posture: SecurityPosture;
}

export interface PortfolioSnapshot extends SnapshotPayload {
  backendLive: boolean;
}

/** The data bundled with the site. Shown at once, and kept when no backend answers. */
export function bundledSnapshot(): PortfolioSnapshot {
  return {
    profile: FALLBACK_PROFILE,
    experiences: FALLBACK_EXPERIENCES,
    projects: FALLBACK_PROJECTS,
    repos: FALLBACK_REPOS,
    skills: FALLBACK_SKILLS,
    posture: FALLBACK_POSTURE,
    backendLive: false,
  };
}

/** True only when every section is present and has the expected basic shape. */
export function isCompleteSnapshot(data: unknown): data is SnapshotPayload {
  if (typeof data !== 'object' || data === null) return false;
  const s = data as Partial<SnapshotPayload>;
  return (
    Array.isArray(s.profile?.roleLenses) &&
    s.profile.roleLenses.length > 0 &&
    Array.isArray(s.experiences) &&
    Array.isArray(s.projects) &&
    Array.isArray(s.repos) &&
    Array.isArray(s.skills) &&
    Array.isArray(s.posture?.pillars)
  );
}

/**
 * Loads the portfolio data with a single request. That request doubles as the backend
 * check: a complete reply means the API is live, anything else means the site runs on its
 * bundled data and in-browser engines.
 */
export async function fetchPortfolioSnapshot(): Promise<PortfolioSnapshot> {
  try {
    const reply = await queuedGet<unknown>(API_ENDPOINTS.portfolio.snapshot, { retries: 0 });
    if (isCompleteSnapshot(reply.data)) {
      setBackendAvailable(true);
      return { ...reply.data, backendLive: true };
    }
  } catch {
    // Fall through: no backend, an old backend, or a reply that is not the API's JSON.
  }
  setBackendAvailable(false);
  return bundledSnapshot();
}
