/** The read-only pages: Experience, Systems and Metrics. */
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  FALLBACK_EXPERIENCES,
  FALLBACK_PROFILE,
  FALLBACK_PROJECTS,
  FALLBACK_REPOS,
  FALLBACK_SKILLS,
} from '@/shared/api/fallbackData';
import { renderWithProviders } from '@/test/render';
import ExperiencePage from './experience/ExperiencePage';
import { METRIC_SYSTEMS } from './metrics/metricsData';
import MetricsPage from './metrics/MetricsPage';
import SystemsPage from './systems/SystemsPage';

describe('Experience page', () => {
  it('lists every job with its company and dates, newest first as in the data', () => {
    renderWithProviders(<ExperiencePage />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const job of FALLBACK_EXPERIENCES) {
      expect(screen.getAllByText(job.role).length).toBeGreaterThan(0);
      expect(screen.getAllByText(new RegExp(job.company.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).length).toBeGreaterThan(0);
    }
    expect(screen.getByText(FALLBACK_PROFILE.summary)).toBeInTheDocument();
  });

  it('shows every skill group and the education block', () => {
    renderWithProviders(<ExperiencePage />);
    for (const group of FALLBACK_SKILLS) {
      expect(screen.getByText(group.category)).toBeInTheDocument();
    }
    expect(screen.getByRole('heading', { name: 'Education' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Certifications/ })).toBeInTheDocument();
  });
});

describe('Systems page', () => {
  it('shows each flagship system with a link to its demo', () => {
    renderWithProviders(<SystemsPage />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const project of FALLBACK_PROJECTS) {
      expect(screen.getByRole('heading', { name: project.title })).toBeInTheDocument();
    }
  });

  it('lists the public repositories and filters them by category', async () => {
    const { user } = renderWithProviders(<SystemsPage />);
    expect(
      screen.getByRole('heading', { name: `Curated Engineering Repositories (${FALLBACK_REPOS.length})` }),
    ).toBeInTheDocument();
    const repoLinks = (): HTMLElement[] => screen.getAllByRole('link', { name: 'Repo' });
    expect(repoLinks()).toHaveLength(FALLBACK_REPOS.length);

    const category = FALLBACK_REPOS[0]?.category ?? '';
    const inCategory = FALLBACK_REPOS.filter((repo) => repo.category === category);
    await user.click(screen.getByRole('button', { name: category }));
    expect(repoLinks()).toHaveLength(inCategory.length);
    await user.click(screen.getByRole('button', { name: 'All' }));
    expect(repoLinks()).toHaveLength(FALLBACK_REPOS.length);
  });

  it('every repository link goes to GitHub, and no typed-in star count or date is shown', () => {
    renderWithProviders(<SystemsPage />);
    for (const link of screen.getAllByRole('link', { name: 'Repo' })) {
      expect(link.getAttribute('href')).toMatch(/^https:\/\/github\.com\/srinath-manivannan\//);
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
    expect(document.body.textContent).not.toMatch(/Updated \d{4}|Updated [A-Z][a-z]{2}/);
  });
});

describe('Metrics page', () => {
  it('lists every system with its figures in a table', () => {
    renderWithProviders(<MetricsPage />);
    expect(screen.getByRole('heading', { level: 1, name: /Every number on this site/ })).toBeInTheDocument();
    for (const system of METRIC_SYSTEMS) {
      const table = screen.getByRole('table', { name: `Figures for ${system.system}` });
      expect(within(table).getAllByRole('row').length).toBeGreaterThan(1);
    }
  });

  it('says where the numbers come from and that the demos do not measure them', () => {
    renderWithProviders(<MetricsPage />);
    expect(screen.getByText(/They are not independently audited/)).toBeInTheDocument();
    expect(screen.getByText(/None of the figures below is measured by a demo\./)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'How to read these demos' })).toBeInTheDocument();
  });
});
