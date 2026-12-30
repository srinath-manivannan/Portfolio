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
        state.profile = action.payload.profile;
        state.experiences = action.payload.experiences;
        state.projects = action.payload.projects;
        state.repos = action.payload.repos;
        state.skills = action.payload.skills;
        state.posture = action.payload.posture;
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
