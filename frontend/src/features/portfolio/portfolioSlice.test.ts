import { describe, expect, it } from 'vitest';
import reducer, { loadPortfolio, sameContent } from '@/features/portfolio/portfolioSlice';
import {
  FALLBACK_EXPERIENCES,
  FALLBACK_PROFILE,
  FALLBACK_PROJECTS,
  FALLBACK_REPOS,
  FALLBACK_SKILLS,
} from '@/shared/api/fallbackData';

const start = reducer(undefined, { type: '@@init' });

/** A fresh copy with the same content, the way a server reply arrives: new objects throughout. */
const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const liveSnapshot = () => ({
  profile: copy(FALLBACK_PROFILE),
  experiences: copy(FALLBACK_EXPERIENCES),
  projects: copy(FALLBACK_PROJECTS),
  repos: copy(FALLBACK_REPOS),
  skills: copy(FALLBACK_SKILLS),
  posture: null,
  backendLive: true,
});

describe('sameContent', () => {
  it('is true for two different objects with the same content', () => {
    expect(sameContent({ a: 1, list: ['x', { y: 2 }] }, { a: 1, list: ['x', { y: 2 }] })).toBe(true);
  });

  it('is false when any value differs', () => {
    expect(sameContent({ a: 1, list: ['x'] }, { a: 1, list: ['y'] })).toBe(false);
    expect(sameContent([1, 2], [1, 2, 3])).toBe(false);
  });

  it('handles "nothing yet" on either side', () => {
    expect(sameContent(null, null)).toBe(true);
    expect(sameContent(null, { a: 1 })).toBe(false);
    expect(sameContent({ a: 1 }, null)).toBe(false);
  });
});

describe('portfolio state', () => {
  it('starts with the data built into the page, while the API is being checked', () => {
    expect(start.profile).toBe(FALLBACK_PROFILE);
    expect(start.projects).toBe(FALLBACK_PROJECTS);
    expect(start.backendMode).toBe('checking');
    expect(start.posture).toBeNull();
  });

  it('a live copy with the same content changes nothing but the API state, so the page is not redrawn', () => {
    const next = reducer(start, loadPortfolio.fulfilled(liveSnapshot(), 'request-1'));
    expect(next.backendMode).toBe('live');
    expect(next.status).toBe('succeeded');
    // The very same objects as before: nothing that reads them sees a change.
    expect(next.profile).toBe(start.profile);
    expect(next.experiences).toBe(start.experiences);
    expect(next.projects).toBe(start.projects);
    expect(next.repos).toBe(start.repos);
    expect(next.skills).toBe(start.skills);
  });

  it('an edit by the owner replaces only the part that changed', () => {
    const snapshot = liveSnapshot();
    const first = snapshot.projects[0];
    if (!first) throw new Error('the built-in data has no project');
    first.title = 'Renamed by the owner';
    const next = reducer(start, loadPortfolio.fulfilled(snapshot, 'request-2'));
    expect(next.projects[0]?.title).toBe('Renamed by the owner');
    expect(next.projects).not.toBe(start.projects);
    expect(next.profile).toBe(start.profile);
    expect(next.experiences).toBe(start.experiences);
  });

  it('keeps the facts the running API reports about itself', () => {
    const posture = { apiVersion: 'v1', environment: 'production' };
    const snapshot = { ...liveSnapshot(), posture: posture as never };
    const next = reducer(start, loadPortfolio.fulfilled(snapshot, 'request-3'));
    expect(next.posture).toEqual(posture);
    const again = reducer(next, loadPortfolio.fulfilled({ ...liveSnapshot(), posture: copy(posture) as never }, 'request-4'));
    expect(again.posture).toBe(next.posture);
  });

  it('with no API the built-in data stays and the demos are marked as running in the browser', () => {
    const next = reducer(start, loadPortfolio.fulfilled({ ...liveSnapshot(), backendLive: false }, 'request-5'));
    expect(next.backendMode).toBe('in-browser');
    expect(next.profile).toBe(start.profile);
  });

  it('a failed load keeps the built-in data and says why', () => {
    const next = reducer(start, loadPortfolio.rejected(new Error('network down'), 'request-6'));
    expect(next.status).toBe('failed');
    expect(next.backendMode).toBe('in-browser');
    expect(next.error).toBe('network down');
    expect(next.projects).toBe(start.projects);
  });

  it('marks the load as running while the request is open', () => {
    const next = reducer({ ...start, error: 'old error' }, loadPortfolio.pending('request-7'));
    expect(next.status).toBe('loading');
    expect(next.error).toBeNull();
  });
});
