import raw from './portfolioData.generated.json';
import type {
  ExperienceItem,
  GithubRepoItem,
  ProfileBundle,
  ProjectItem,
  SkillGroup,
} from '@/shared/types/portfolio.types';

/**
 * Typed view of portfolioData.generated.json: the profile, experience, projects, repos and
 * skills exactly as the backend holds them. Written by
 * tools/demo_data/export_demo_data.py; do not edit the JSON by hand. The site shows this data
 * at once and keeps it when no backend answers.
 */
interface PortfolioData {
  profile: ProfileBundle;
  experiences: ExperienceItem[];
  projects: ProjectItem[];
  repos: GithubRepoItem[];
  skills: SkillGroup[];
}

export const PORTFOLIO_DATA = raw as PortfolioData;
