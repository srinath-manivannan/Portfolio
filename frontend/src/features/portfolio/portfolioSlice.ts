import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  FALLBACK_EXPERIENCES,
  FALLBACK_PROFILE,
  FALLBACK_PROJECTS,
  FALLBACK_REPOS,
  FALLBACK_SKILLS,
} from '@/shared/api/fallbackData';
import { fetchPortfolioSnapshot } from '@/features/portfolio/portfolioService';
import type {
  BackendMode,
  ExperienceItem,
  GithubRepoItem,
  ProfileBundle,
  ProjectItem,
  RequestStatus,
  SecurityPosture,
  SkillGroup,
} from '@/shared/types/portfolio.types';

interface PortfolioState {
  profile: ProfileBundle;
  experiences: ExperienceItem[];
  projects: ProjectItem[];
  repos: GithubRepoItem[];
  skills: SkillGroup[];
  /** Facts from the running API; null until it answers, and when there is none. */
  posture: SecurityPosture | null;
  backendMode: BackendMode;
  status: RequestStatus;
  error: string | null;
}

const initialState: PortfolioState = {
  profile: FALLBACK_PROFILE,
  experiences: FALLBACK_EXPERIENCES,
  projects: FALLBACK_PROJECTS,
  repos: FALLBACK_REPOS,
  skills: FALLBACK_SKILLS,
  posture: null,
  backendMode: 'checking',
  status: 'idle',
  error: null,
};

/**
 * True when two pieces of site data hold the same content. Both come from JSON with a fixed
 * key order (the server writes the same model the bundle was exported from), so comparing
 * the JSON text is exact and cheap for a few kilobytes.
 */
export function sameContent(current: unknown, incoming: unknown): boolean {
  return current === incoming || JSON.stringify(current) === JSON.stringify(incoming);
}

export const loadPortfolio = createAsyncThunk('portfolio/loadAll', async () => {
  return fetchPortfolioSnapshot();
});

const portfolioSlice = createSlice({
  name: 'portfolio',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadPortfolio.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadPortfolio.fulfilled, (state, action) => {
        state.status = 'succeeded';
        // The live copy is normally the same as the data built into the page. Each part is
        // replaced only when it really differs, so an unchanged page is not drawn a second time.
        if (!sameContent(state.profile, action.payload.profile)) state.profile = action.payload.profile;
        if (!sameContent(state.experiences, action.payload.experiences)) state.experiences = action.payload.experiences;
        if (!sameContent(state.projects, action.payload.projects)) state.projects = action.payload.projects;
        if (!sameContent(state.repos, action.payload.repos)) state.repos = action.payload.repos;
        if (!sameContent(state.skills, action.payload.skills)) state.skills = action.payload.skills;
        if (!sameContent(state.posture, action.payload.posture)) state.posture = action.payload.posture;
        state.backendMode = action.payload.backendLive ? 'live' : 'in-browser';
      })
      .addCase(loadPortfolio.rejected, (state, action) => {
        state.status = 'failed';
        state.backendMode = 'in-browser';
        state.error = action.error.message ?? 'Could not reach backend API.';
      });
  },
});

export default portfolioSlice.reducer;
