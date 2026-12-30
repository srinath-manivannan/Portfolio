import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// The 3D stage needs a real graphics context. The browser tests drive it; here it is a stand-in.
vi.mock('@/features/portfolio/Hero3DShowcase', () => ({
  Hero3DShowcase: () => <div data-testid="hero-stage" />,
}));

import { FALLBACK_PROFILE, FALLBACK_PROJECTS } from '@/shared/api/fallbackData';
import { setBackendAvailable } from '@/shared/api/httpClient';
import { renderWithProviders } from '@/test/render';
import HomePage from './HomePage';

const lens = (id: string) => {
  const found = FALLBACK_PROFILE.roleLenses.find((item) => item.id === id);
  if (!found) throw new Error(`no role view "${id}"`);
  return found;
};

const titleOf = (projectId: string): string =>
  FALLBACK_PROJECTS.find((project) => project.id === projectId)?.title ?? `missing ${projectId}`;

beforeEach(() => {
  setBackendAvailable(false);
});

describe('Home page', () => {
  it('has one main heading, the resume download and the three main actions', () => {
    renderWithProviders(<HomePage />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const resume = screen.getByRole('link', { name: /Download resume/ });
    expect(resume).toHaveAttribute('href', '/Srinath-Manivannan-Resume.pdf');
    expect(resume).toHaveAttribute('download', 'Srinath-Manivannan-Resume.pdf');
    expect(screen.getByRole('link', { name: /Try the live demos/ })).toHaveAttribute('href', '/labs/search');
    expect(screen.getByRole('link', { name: 'Hire / Connect' })).toHaveAttribute('href', '/contact');
    expect(screen.getByTestId('hero-stage')).toBeInTheDocument();
  });

  it('states the experience as 3.5+ years, next to the location', () => {
    renderWithProviders(<HomePage />);
    expect(screen.getByText(`${FALLBACK_PROFILE.location} · 3.5+ years`)).toBeInTheDocument();
  });

  it('shows every headline number with its label', () => {
    renderWithProviders(<HomePage />);
    for (const metric of FALLBACK_PROFILE.metrics) {
      expect(screen.getByText(metric.label)).toBeInTheDocument();
      expect(screen.getByText(metric.detail)).toBeInTheDocument();
    }
  });

  it('opens with the "All roles" view and its featured systems in order', () => {
    renderWithProviders(<HomePage />);
    const all = lens('all');
    expect(screen.getByText(all.eyebrow)).toBeInTheDocument();
    expect(screen.getByText(`PRIORITY STACK · ${all.label.toUpperCase()}`)).toBeInTheDocument();
    const shown = screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
    const expected = all.featuredProjectIds.slice(0, 6).map(titleOf);
    expect(shown.filter((title) => expected.includes(title ?? ''))).toEqual(expected);
  });

  it('says which role view is chosen in a way a screen reader can read, not by colour alone', async () => {
    const { user } = renderWithProviders(<HomePage />);
    const picker = screen.getByRole('group', { name: /HIRING FOR A ROLE\?/ });
    const pressed = () =>
      within(picker)
        .getAllByRole('button', { pressed: true })
        .map((chip) => chip.textContent);
    expect(pressed()).toEqual([lens('all').label]);

    await user.click(within(picker).getByRole('button', { name: lens('mern').label }));
    expect(pressed()).toEqual([lens('mern').label]);
    // The copy-link chip is an action, not a choice: it carries no pressed state.
    expect(within(picker).getByRole('button', { name: 'Copy link to this view' })).not.toHaveAttribute('aria-pressed');
  });

  it('picking a role changes the pitch, the priority skills and the order of the systems', async () => {
    const { user, store } = renderWithProviders(<HomePage />);
    const frontend = lens('frontend');
    await user.click(screen.getByRole('button', { name: frontend.label }));

    expect(store.getState().ui.activeRoleLens).toBe('frontend');
    expect(screen.getByText(frontend.eyebrow)).toBeInTheDocument();
    expect(screen.getByText(frontend.heroSub)).toBeInTheDocument();
    for (const skill of frontend.prioritySkills) expect(screen.getAllByText(skill).length).toBeGreaterThan(0);

    const expected = frontend.featuredProjectIds.slice(0, 6).map(titleOf);
    const shown = screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
    expect(shown.filter((title) => expected.includes(title ?? ''))).toEqual(expected);
  });

  it('copies a link that opens the same role view', async () => {
    const { user } = renderWithProviders(<HomePage />);
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    await user.click(screen.getByRole('button', { name: lens('fde').label }));
    await user.click(screen.getByRole('button', { name: 'Copy link to this view' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Link copied' })).toBeInTheDocument());
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/?role=fde`);
  });

  it('the plain view copies a link without a role', async () => {
    const { user } = renderWithProviders(<HomePage />);
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    await user.click(screen.getByRole('button', { name: 'Copy link to this view' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/`));
  });

  it('lists the six demo cards, each linking to its page, with no rule-count claim', () => {
    renderWithProviders(<HomePage />);
    const section = screen.getByText(/Run it live\./).closest('div')?.parentElement?.parentElement as HTMLElement;
    const hrefs = within(section)
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'));
    for (const route of ['/labs/search', '/labs/rag', '/labs/voice', '/labs/warehouse', '/labs/extract', '/security']) {
      expect(hrefs).toContain(route);
    }
    expect(screen.getByText('Security Checks You Can Run')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/217|Distroless/);
  });

  it('shows the awards with who gave them and when', () => {
    renderWithProviders(<HomePage />);
    for (const award of FALLBACK_PROFILE.awards) {
      expect(screen.getByText(award.title)).toBeInTheDocument();
      expect(screen.getByText(`${award.org} · ${award.year}`)).toBeInTheDocument();
    }
  });

  it('outside links open in a new tab without handing over the opener', () => {
    renderWithProviders(<HomePage />);
    const outside = screen.getAllByRole('link').filter((link) => link.getAttribute('target') === '_blank');
    expect(outside.length).toBeGreaterThan(0);
    for (const link of outside) {
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(link.getAttribute('href')).toMatch(/^https:\/\//);
    }
  });
});
