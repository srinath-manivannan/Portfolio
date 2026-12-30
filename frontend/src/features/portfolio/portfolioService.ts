import { API_ENDPOINTS } from '@/shared/api/endpoints';
import { probeBackendHealth, queuedGet, setBackendAvailable } from '@/shared/api/httpClient';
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

export interface PortfolioSnapshot {
  profile: ProfileBundle;
  experiences: ExperienceItem[];
  projects: ProjectItem[];
  repos: GithubRepoItem[];
  skills: SkillGroup[];
  posture: SecurityPosture;
  backendLive: boolean;
}

export async function fetchPortfolioSnapshot(): Promise<PortfolioSnapshot> {
  const isLive = await probeBackendHealth();
  if (!isLive) {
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

  try {
    const [profileRes, expRes, projRes, reposRes, skillsRes, postureRes] = await Promise.all([
      queuedGet<ProfileBundle>(API_ENDPOINTS.portfolio.profile),
      queuedGet<ExperienceItem[]>(API_ENDPOINTS.portfolio.experience),
      queuedGet<ProjectItem[]>(API_ENDPOINTS.portfolio.projects),
      queuedGet<GithubRepoItem[]>(API_ENDPOINTS.portfolio.repos),
      queuedGet<SkillGroup[]>(API_ENDPOINTS.portfolio.skills),
      queuedGet<SecurityPosture>(API_ENDPOINTS.portfolio.securityPosture),
    ]);
    if (
      !profileRes.data?.roleLenses?.length ||
      !Array.isArray(expRes.data) ||
      !Array.isArray(projRes.data) ||
      !Array.isArray(reposRes.data) ||
      !Array.isArray(skillsRes.data) ||
      !postureRes.data?.pillars
    ) {
      setBackendAvailable(false);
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
    return {
      profile: profileRes.data,
      experiences: expRes.data,
      projects: projRes.data,
      repos: reposRes.data,
      skills: skillsRes.data,
      posture: postureRes.data,
      backendLive: true,
    };
  } catch {
    setBackendAvailable(false);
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
}
