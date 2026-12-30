import { screen, waitFor, within } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  getAdminSession: vi.fn(),
  loginAdmin: vi.fn(),
  logoutAdmin: vi.fn(),
  fetchAuditLog: vi.fn(),
  saveProfile: vi.fn(),
  saveProject: vi.fn(),
  removeProject: vi.fn(),
  saveExperience: vi.fn(),
  removeExperience: vi.fn(),
  exportStoreBackup: vi.fn(),
  resetStoreDefaults: vi.fn(),
}));
vi.mock('./adminService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./adminService')>()),
  ...api,
}));
vi.mock('@/features/portfolio/portfolioService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/portfolio/portfolioService')>();
  return { ...actual, fetchPortfolioSnapshot: vi.fn(async () => ({ ...actual.bundledSnapshot(), backendLive: true })) };
});

import { makeStore, type RootState } from '@/app/store';
import { renderWithProviders } from '@/test/render';
import AdminDashboardPage from './AdminDashboardPage';
import { AdminGuard } from './AdminGuard';
import AdminLoginPage from './AdminLoginPage';

const OWNER = 'owner@example.com';
const SESSION = { authenticated: true, configured: true, email: OWNER, expiresAt: '2026-12-30T12:00:00Z', storage: 'file' as const };
const NO_SESSION = { authenticated: false, configured: true, email: null, expiresAt: null, storage: null };

function Where() {
  return <span data-testid="where">{useLocation().pathname}</span>;
}

const base = (): RootState => makeStore().getState();
const liveSite = (): Partial<RootState> => ({ portfolio: { ...base().portfolio, backendMode: 'live' } });
const signedIn = (storage: 'file' | 'temporary' | 'memory' = 'file'): Partial<RootState> => ({
  ...liveSite(),
  admin: { ...base().admin, authenticated: true, configured: true, email: OWNER, storage, sessionStatus: 'succeeded' },
});

function renderArea(route: string, preloadedState?: Partial<RootState>) {
  return renderWithProviders(
    <>
      <Where />
      <Routes>
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route
          path="/admin/dashboard"
          element={
            <AdminGuard>
              <AdminDashboardPage />
            </AdminGuard>
          }
        />
      </Routes>
    </>,
    { route, preloadedState },
  );
}

beforeEach(() => {
  for (const mock of Object.values(api)) mock.mockReset();
  api.getAdminSession.mockResolvedValue(NO_SESSION);
  api.fetchAuditLog.mockResolvedValue([]);
  api.logoutAdmin.mockResolvedValue(undefined);
});

describe('Owner login', () => {
  it('is switched off on a copy of the site that has no API', async () => {
    renderArea('/admin/login', { portfolio: { ...base().portfolio, backendMode: 'in-browser' } });
    expect(screen.getByRole('button', { name: 'Server needed to sign in' })).toBeDisabled();
    expect(screen.getByLabelText(/Owner Password/)).toBeDisabled();
    expect(screen.getByText(/not connected on this address, so the site is read-only/)).toBeInTheDocument();
  });

  it('warns when the server has no owner password set', async () => {
    api.getAdminSession.mockResolvedValue({ ...NO_SESSION, configured: false });
    renderArea('/admin/login', liveSite());
    expect(await screen.findByText(/is not set yet/)).toBeInTheDocument();
  });

  it('a wrong password shows the server message, empties the field and keeps the visitor out', async () => {
    api.loginAdmin.mockRejectedValue(new Error('Invalid owner credentials.'));
    const { user, store } = renderArea('/admin/login', liveSite());
    const password = screen.getByLabelText(/Owner Password/);
    await user.type(password, 'guess-123');
    await user.click(screen.getByRole('button', { name: 'Sign In as Owner' }));

    expect(await screen.findByText('Invalid owner credentials.')).toBeInTheDocument();
    expect(password).toHaveValue('');
    expect(screen.getByTestId('where')).toHaveTextContent('/admin/login');
    expect(store.getState().admin.authenticated).toBe(false);
  });

  it('a correct password opens the dashboard, and the password is never kept in the store', async () => {
    api.loginAdmin.mockResolvedValue(SESSION);
    const { user, store } = renderArea('/admin/login', liveSite());
    await user.type(screen.getByLabelText(/Owner Password/), 'a-long-secret-phrase');
    await user.click(screen.getByRole('button', { name: 'Sign In as Owner' }));

    expect(await screen.findByRole('heading', { name: 'Portfolio Live Editor' })).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('/admin/dashboard');
    expect(api.loginAdmin).toHaveBeenCalledWith('srinathmpro2001@gmail.com', 'a-long-secret-phrase');
    expect(JSON.stringify(store.getState())).not.toContain('a-long-secret-phrase');
  });

  it('an owner who is already signed in goes straight to the dashboard', async () => {
    api.getAdminSession.mockResolvedValue(SESSION);
    renderArea('/admin/login', liveSite());
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/admin/dashboard'));
  });
});

describe('Owner guard', () => {
  it('sends a visitor without a session to the login page', async () => {
    renderArea('/admin/dashboard', liveSite());
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/admin/login'));
    expect(screen.queryByRole('heading', { name: 'Portfolio Live Editor' })).not.toBeInTheDocument();
    expect(api.fetchAuditLog).not.toHaveBeenCalled();
  });

  it('shows a loading state while the session is being checked, never the editor', () => {
    api.getAdminSession.mockReturnValue(new Promise(() => undefined));
    renderArea('/admin/dashboard', liveSite());
    expect(screen.getByLabelText('Loading content')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Portfolio Live Editor' })).not.toBeInTheDocument();
  });

  it('lets the owner in when the server confirms the session', async () => {
    api.getAdminSession.mockResolvedValue(SESSION);
    renderArea('/admin/dashboard', liveSite());
    expect(await screen.findByRole('heading', { name: 'Portfolio Live Editor' })).toBeInTheDocument();
    expect(screen.getByText(`OWNER-ONLY CMS · ${OWNER}`)).toBeInTheDocument();
  });
});

describe('Owner dashboard', () => {
  it('saves the profile fields as typed and confirms it', async () => {
    api.saveProfile.mockResolvedValue(undefined);
    const { user } = renderArea('/admin/dashboard', signedIn());
    const headline = await screen.findByLabelText('Headline');
    await user.clear(headline);
    await user.type(headline, 'AI engineer who ships');
    await user.click(screen.getByRole('button', { name: 'Save Profile Live' }));

    expect(await screen.findByText('Profile updated live.')).toBeInTheDocument();
    expect(api.saveProfile).toHaveBeenCalledTimes(1);
    expect(api.saveProfile.mock.calls[0]?.[0]).toMatchObject({ headline: 'AI engineer who ships' });
  });

  it('shows the server message when a save is refused', async () => {
    api.saveProfile.mockRejectedValue(new Error('Owner authentication required.'));
    const { user } = renderArea('/admin/dashboard', signedIn());
    await user.click(await screen.findByRole('button', { name: 'Save Profile Live' }));
    expect(await screen.findByText('Owner authentication required.')).toBeInTheDocument();
  });

  it.each([
    ['temporary', /temporary storage/],
    ['memory', /memory/i],
  ] as const)('warns the owner when edits are kept in %s storage', async (storage, text) => {
    renderArea('/admin/dashboard', signedIn(storage));
    await screen.findByRole('heading', { name: 'Portfolio Live Editor' });
    expect(screen.getByRole('alert')).toHaveTextContent(text);
  });

  it('shows no storage warning when edits go to a file', async () => {
    renderArea('/admin/dashboard', signedIn('file'));
    await screen.findByRole('heading', { name: 'Portfolio Live Editor' });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('asks before deleting a project, and Cancel deletes nothing', async () => {
    api.removeProject.mockResolvedValue(undefined);
    const { user, store } = renderArea('/admin/dashboard', signedIn());
    const project = store.getState().portfolio.projects[0];
    if (!project) throw new Error('expected at least one project');
    await user.click(await screen.findByRole('tab', { name: /^Projects/ }));

    await user.click(screen.getByRole('button', { name: `Delete project ${project.title}` }));
    const dialog = await screen.findByRole('dialog', { name: `Delete "${project.title}"?` });
    expect(within(dialog).getByText(/cannot be undone/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.removeProject).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: `Delete project ${project.title}` }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete project' }));
    await waitFor(() => expect(api.removeProject).toHaveBeenCalledWith(project.id));
    expect(await screen.findByText(`Deleted "${project.title}".`)).toBeInTheDocument();
  });

  it('asks before deleting a job entry', async () => {
    api.removeExperience.mockResolvedValue(undefined);
    const { user, store } = renderArea('/admin/dashboard', signedIn());
    const job = store.getState().portfolio.experiences[0];
    if (!job) throw new Error('expected at least one experience');
    await user.click(await screen.findByRole('tab', { name: /^Experience/ }));
    await user.click(screen.getByRole('button', { name: `Delete experience ${job.role}` }));
    expect(api.removeExperience).not.toHaveBeenCalled();
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete experience' }));
    await waitFor(() => expect(api.removeExperience).toHaveBeenCalledWith(job.id));
  });

  it('asks before resetting every edit', async () => {
    api.resetStoreDefaults.mockResolvedValue(undefined);
    const { user } = renderArea('/admin/dashboard', signedIn());
    await user.click(await screen.findByRole('tab', { name: 'Audit & Backup' }));
    await user.click(screen.getByRole('button', { name: 'Reset to Resume Defaults' }));
    expect(api.resetStoreDefaults).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Download a backup first/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Reset everything' }));
    await waitFor(() => expect(api.resetStoreDefaults).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Restored seeded resume defaults.')).toBeInTheDocument();
  });

  it('saves a new project with a clean id, split bullets and stack', async () => {
    api.saveProject.mockResolvedValue(undefined);
    const { user } = renderArea('/admin/dashboard', signedIn());
    await user.click(await screen.findByRole('tab', { name: /^Projects/ }));
    await user.type(screen.getByLabelText(/Slug ID/), 'Voice Agent v2!');
    await user.type(screen.getByLabelText('Title'), 'Voice agent v2');
    await user.type(screen.getByLabelText(/Impact Bullets/), 'Faster first audio{Enter}{Enter}Lower cost per minute');
    await user.type(screen.getByLabelText(/Tech Stack/), 'FastAPI, Gemini Live ,, WebSockets');
    await user.click(screen.getByRole('button', { name: 'Create Project' }));

    await waitFor(() => expect(api.saveProject).toHaveBeenCalledTimes(1));
    const [payload, isNew] = api.saveProject.mock.calls[0] ?? [];
    expect(isNew).toBe(true);
    expect(payload).toMatchObject({
      id: 'voice-agent-v2',
      title: 'Voice agent v2',
      impact: ['Faster first audio', 'Lower cost per minute'],
      stack: ['FastAPI', 'Gemini Live', 'WebSockets'],
      liveUrl: null,
      githubUrl: null,
    });
  });

  it('editing a project loads it into the form with its id locked, and saves it as an update', async () => {
    api.saveProject.mockResolvedValue(undefined);
    const { user, store } = renderArea('/admin/dashboard', signedIn());
    const project = store.getState().portfolio.projects[0];
    if (!project) throw new Error('expected at least one project');
    await user.click(await screen.findByRole('tab', { name: /^Projects/ }));
    await user.click(screen.getAllByRole('button', { name: /^Edit project / })[0] as HTMLElement);

    expect(screen.getByRole('heading', { name: `Edit: ${project.id}` })).toBeInTheDocument();
    expect(screen.getByLabelText(/Slug ID/)).toBeDisabled();
    expect(screen.getByLabelText('Title')).toHaveValue(project.title);
    expect(screen.getByLabelText(/Impact Bullets/)).toHaveValue(project.impact.join('\n'));

    const title = screen.getByLabelText('Title');
    await user.clear(title);
    await user.type(title, 'Renamed system');
    await user.click(screen.getByRole('button', { name: 'Update Project' }));
    await waitFor(() => expect(api.saveProject).toHaveBeenCalledTimes(1));
    const [payload, isNew] = api.saveProject.mock.calls[0] ?? [];
    expect(isNew).toBe(false);
    expect(payload).toMatchObject({ id: project.id, title: 'Renamed system', impact: project.impact });

    // After saving, the form is ready for a new project again.
    expect(await screen.findByRole('heading', { name: 'Add New Project' })).toBeInTheDocument();
  });

  it('"New" leaves edit mode without saving anything', async () => {
    const { user } = renderArea('/admin/dashboard', signedIn());
    await user.click(await screen.findByRole('tab', { name: /^Projects/ }));
    await user.click(screen.getAllByRole('button', { name: /^Edit project / })[0] as HTMLElement);
    await user.click(screen.getByRole('button', { name: 'New' }));
    expect(screen.getByRole('heading', { name: 'Add New Project' })).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('');
    expect(api.saveProject).not.toHaveBeenCalled();
  });

  it('saves a new job entry with its bullets and stack split', async () => {
    api.saveExperience.mockResolvedValue(undefined);
    const { user } = renderArea('/admin/dashboard', signedIn());
    await user.click(await screen.findByRole('tab', { name: /^Experience/ }));
    await user.type(screen.getByLabelText(/^ID/), 'Acme AI');
    await user.type(screen.getByLabelText('Role Title'), 'AI Engineer');
    await user.type(screen.getByLabelText('Company'), 'Acme');
    await user.type(screen.getByLabelText(/Bullets/), 'Built search{Enter}Cut cost');
    await user.type(screen.getByLabelText(/^Stack/), 'Python, FastAPI');
    await user.click(screen.getByRole('checkbox', { name: 'Current Role' }));
    await user.click(screen.getByRole('button', { name: 'Create Role' }));

    await waitFor(() => expect(api.saveExperience).toHaveBeenCalledTimes(1));
    const [payload, isNew] = api.saveExperience.mock.calls[0] ?? [];
    expect(isNew).toBe(true);
    expect(payload).toMatchObject({
      id: 'acme-ai',
      role: 'AI Engineer',
      company: 'Acme',
      current: true,
      bullets: ['Built search', 'Cut cost'],
      stack: ['Python', 'FastAPI'],
    });
    expect(await screen.findByText('Experience "AI Engineer" saved live.')).toBeInTheDocument();
  });

  it('editing a job entry loads it into the form', async () => {
    const { user, store } = renderArea('/admin/dashboard', signedIn());
    const job = store.getState().portfolio.experiences[0];
    if (!job) throw new Error('expected at least one experience');
    await user.click(await screen.findByRole('tab', { name: /^Experience/ }));
    await user.click(screen.getAllByRole('button', { name: /^Edit experience / })[0] as HTMLElement);
    expect(screen.getByLabelText('Role Title')).toHaveValue(job.role);
    expect(screen.getByLabelText(/^ID/)).toBeDisabled();
  });

  it('shows the server message when a delete or a project save fails', async () => {
    api.removeProject.mockRejectedValue(new Error('Storage is read-only.'));
    api.saveProject.mockRejectedValue(new Error('Request validation failed.'));
    const { user, store } = renderArea('/admin/dashboard', signedIn());
    const project = store.getState().portfolio.projects[0];
    if (!project) throw new Error('expected at least one project');
    await user.click(await screen.findByRole('tab', { name: /^Projects/ }));

    await user.click(screen.getByRole('button', { name: `Delete project ${project.title}` }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete project' }));
    expect(await screen.findByText('Storage is read-only.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Create Project' }));
    expect(await screen.findByText('Request validation failed.')).toBeInTheDocument();
  });

  it('downloads a backup of everything as a JSON file', async () => {
    api.exportStoreBackup.mockResolvedValue({ profile: { headline: 'x' }, projects: [] });
    let saved = '';
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn((blob: Blob) => {
        void blob.text().then((text) => (saved = text));
        return 'blob:backup';
      }),
    });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    const { user } = renderArea('/admin/dashboard', signedIn());
    await user.click(await screen.findByRole('tab', { name: 'Audit & Backup' }));
    await user.click(screen.getByRole('button', { name: 'Download JSON Backup' }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(JSON.parse(saved)).toEqual({ profile: { headline: 'x' }, projects: [] }));
    click.mockRestore();
  });

  it('says so when the backup cannot be fetched', async () => {
    api.exportStoreBackup.mockRejectedValue(new Error('Owner authentication required.'));
    const { user } = renderArea('/admin/dashboard', signedIn());
    await user.click(await screen.findByRole('tab', { name: 'Audit & Backup' }));
    await user.click(screen.getByRole('button', { name: 'Download JSON Backup' }));
    expect(await screen.findByText('Owner authentication required.')).toBeInTheDocument();
    expect(screen.getByText('No audit entries yet.')).toBeInTheDocument();
  });

  it('lists the audit entries the server returned', async () => {
    api.fetchAuditLog.mockResolvedValue([
      { id: 'a1', action: 'profile.update', target: 'profile', timestamp: '2026-12-30T09:00:00Z', detail: 'headline' },
    ]);
    const { user } = renderArea('/admin/dashboard', signedIn());
    await user.click(await screen.findByRole('tab', { name: 'Audit & Backup' }));
    expect(await screen.findByText('profile.update')).toBeInTheDocument();
    expect(screen.getByText('2026-12-30T09:00:00Z')).toBeInTheDocument();
  });

  it('signing out ends the session and returns to the login page', async () => {
    const { user, store } = renderArea('/admin/dashboard', signedIn());
    await user.click(await screen.findByRole('button', { name: 'Sign Out' }));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/admin/login'));
    expect(api.logoutAdmin).toHaveBeenCalledTimes(1);
    expect(store.getState().admin.authenticated).toBe(false);
  });
});
