import { PORTFOLIO_DATA } from '@/shared/demo/portfolioData';
import type {
  ExperienceItem,
  GithubRepoItem,
  ProfileBundle,
  ProjectItem,
  SkillGroup,
} from '@/shared/types/portfolio.types';

/**
 * The portfolio data the site carries with it: shown at once, and kept when no backend
 * answers. It is the backend's own data, exported by tools/demo_data/export_demo_data.py,
 * so the static site and the API can never disagree about a date, a number or a link.
 */
export const FALLBACK_PROFILE: ProfileBundle = PORTFOLIO_DATA.profile;
export const FALLBACK_EXPERIENCES: ExperienceItem[] = PORTFOLIO_DATA.experiences;
export const FALLBACK_PROJECTS: ProjectItem[] = PORTFOLIO_DATA.projects;
export const FALLBACK_REPOS: GithubRepoItem[] = PORTFOLIO_DATA.repos;
export const FALLBACK_SKILLS: SkillGroup[] = PORTFOLIO_DATA.skills;
