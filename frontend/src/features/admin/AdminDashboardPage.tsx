import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  FormControlLabel,
  Grid2,
  Paper,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { Download, LogOut, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { loadPortfolio } from '@/features/portfolio/portfolioSlice';
import { loadAuditLog, signOutOwner } from '@/features/admin/adminSlice';
import { ConfirmDialog, type PendingConfirm } from '@/features/admin/ConfirmDialog';
import { toSlug } from '@/features/admin/slug';
import {
  exportStoreBackup,
  extractAdminError,
  removeExperience,
  removeProject,
  resetStoreDefaults,
  saveExperience,
  saveProfile,
  saveProject,
} from '@/features/admin/adminService';
import type {
  ExperienceUpsertPayload,
  ProjectUpsertPayload,
} from '@/features/admin/admin.types';

const EMPTY_PROJECT: ProjectUpsertPayload = {
  id: '',
  title: '',
  org: '',
  period: '2026',
  category: 'AI Systems',
  tagline: '',
  impact: [],
  stack: [],
  liveUrl: null,
  githubUrl: null,
  labRoute: '/systems',
};

const EMPTY_EXP: ExperienceUpsertPayload = {
  id: '',
  role: '',
  company: '',
  location: 'Chennai, India',
  period: '2026 – Present',
  current: false,
  summary: '',
  bullets: [],
  stack: [],
};

export default function AdminDashboardPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { email, auditLog, storage } = useAppSelector((s) => s.admin);
  const { profile, projects, experiences } = useAppSelector((s) => s.portfolio);

  const [tab, setTab] = useState<'profile' | 'projects' | 'experience' | 'audit'>('profile');
  const [notice, setNotice] = useState<{ severity: 'success' | 'error'; text: string } | null>(null);
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null);

  const safeProjects = projects ?? [];
  const safeExperiences = experiences ?? [];
  const safeAuditLog = auditLog ?? [];

  const [headline, setHeadline] = useState(profile?.headline ?? '');
  const [tagline, setTagline] = useState(profile?.tagline ?? '');
  const [location, setLocation] = useState(profile?.location ?? '');
  const [availability, setAvailability] = useState(profile?.availability ?? '');
  const [summary, setSummary] = useState(profile?.summary ?? '');

  const [projForm, setProjForm] = useState<ProjectUpsertPayload>(EMPTY_PROJECT);
  const [projImpactText, setProjImpactText] = useState('');
  const [projStackText, setProjStackText] = useState('');
  const [projIsNew, setProjIsNew] = useState(true);

  const [expForm, setExpForm] = useState<ExperienceUpsertPayload>(EMPTY_EXP);
  const [expBulletsText, setExpBulletsText] = useState('');
  const [expStackText, setExpStackText] = useState('');
  const [expIsNew, setExpIsNew] = useState(true);

  useEffect(() => {
    void dispatch(loadAuditLog());
  }, [dispatch]);

  useEffect(() => {
    setHeadline(profile?.headline ?? '');
    setTagline(profile?.tagline ?? '');
    setLocation(profile?.location ?? '');
    setAvailability(profile?.availability ?? '');
    setSummary(profile?.summary ?? '');
  }, [profile]);

  const refreshAll = async (msg: string) => {
    await dispatch(loadPortfolio());
    await dispatch(loadAuditLog());
    setNotice({ severity: 'success', text: msg });
  };

  /** Runs an owner action, then reloads the data and says what happened (or what failed). */
  const runAndReport = (action: () => Promise<void>, done: string): void => {
    setNotice(null);
    void action()
      .then(() => refreshAll(done))
      .catch((err: unknown) => setNotice({ severity: 'error', text: extractAdminError(err) }));
  };

  const handleSaveProfile = async () => {
    setNotice(null);
    try {
      await saveProfile({ headline, tagline, location, availability, summary });
      await refreshAll('Profile updated live.');
    } catch (err) {
      setNotice({ severity: 'error', text: extractAdminError(err) });
    }
  };

  const handleSaveProject = async () => {
    setNotice(null);
    try {
      const payload: ProjectUpsertPayload = {
        ...projForm,
        id: toSlug(projForm.id),
        impact: projImpactText.split('\n').map((s) => s.trim()).filter(Boolean),
        stack: projStackText.split(',').map((s) => s.trim()).filter(Boolean),
        liveUrl: projForm.liveUrl?.trim() || null,
        githubUrl: projForm.githubUrl?.trim() || null,
      };
      await saveProject(payload, projIsNew);
      setProjForm(EMPTY_PROJECT);
      setProjImpactText('');
      setProjStackText('');
      setProjIsNew(true);
      await refreshAll(`Project "${payload.title}" saved live.`);
    } catch (err) {
      setNotice({ severity: 'error', text: extractAdminError(err) });
    }
  };

  const handleSaveExp = async () => {
    setNotice(null);
    try {
      const payload: ExperienceUpsertPayload = {
        ...expForm,
        id: toSlug(expForm.id),
        bullets: expBulletsText.split('\n').map((s) => s.trim()).filter(Boolean),
        stack: expStackText.split(',').map((s) => s.trim()).filter(Boolean),
      };
      await saveExperience(payload, expIsNew);
      setExpForm(EMPTY_EXP);
      setExpBulletsText('');
      setExpStackText('');
      setExpIsNew(true);
      await refreshAll(`Experience "${payload.role}" saved live.`);
    } catch (err) {
      setNotice({ severity: 'error', text: extractAdminError(err) });
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const data = await exportStoreBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'srinath-portfolio-backup.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setNotice({ severity: 'error', text: extractAdminError(err) });
    }
  };

  const handleLogout = async () => {
    await dispatch(signOutOwner());
    navigate('/admin/login', { replace: true });
  };

  return (
    <Container maxWidth="xl" sx={{ py: 5 }}>
      <Stack spacing={3}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={2}
        >
          <Box>
            <Typography variant="caption" className="mono" color="primary.main">
              OWNER-ONLY CMS · {email}
            </Typography>
            <Typography variant="h2" component="h1" sx={{ fontSize: { xs: '1.8rem', md: '2.4rem' } }}>
              Portfolio Live Editor
            </Typography>
          </Box>
          <Button variant="outlined" color="inherit" startIcon={<LogOut size={16} />} onClick={() => void handleLogout()}>
            Sign Out
          </Button>
        </Stack>

        {storage && storage !== 'file' && (
          <Alert severity="warning">
            {storage === 'temporary'
              ? 'This server keeps edits in temporary storage. They disappear when the server instance is replaced, and other instances do not see them. This is how Vercel works. Download a backup after editing; for lasting changes, edit the data files in the repository.'
              : 'This server cannot write to disk. Edits live in memory only and disappear when the server restarts. Download a backup after editing.'}
          </Alert>
        )}

        {notice && <Alert severity={notice.severity}>{notice.text}</Alert>}

        <Paper sx={{ px: 1.5 }}>
          <Tabs value={tab} onChange={(_, v: typeof tab) => setTab(v)} variant="scrollable" scrollButtons="auto">
            <Tab value="profile" label="Profile" />
            <Tab value="projects" label={`Projects (${safeProjects.length})`} />
            <Tab value="experience" label={`Experience (${safeExperiences.length})`} />
            <Tab value="audit" label="Audit & Backup" />
          </Tabs>
        </Paper>

        {tab === 'profile' && (
          <Paper sx={{ p: 3 }}>
            <Stack spacing={2.2} maxWidth={760}>
              <TextField label="Headline" size="small" value={headline} onChange={(e) => setHeadline(e.target.value)} />
              <TextField label="Tagline" size="small" value={tagline} onChange={(e) => setTagline(e.target.value)} />
              <Grid2 container spacing={2}>
                <Grid2 size={{ xs: 12, sm: 6 }}>
                  <TextField label="Location" fullWidth size="small" value={location} onChange={(e) => setLocation(e.target.value)} />
                </Grid2>
                <Grid2 size={{ xs: 12, sm: 6 }}>
                  <TextField label="Availability" fullWidth size="small" value={availability} onChange={(e) => setAvailability(e.target.value)} />
                </Grid2>
              </Grid2>
              <TextField label="Summary" multiline minRows={4} value={summary} onChange={(e) => setSummary(e.target.value)} />
              <Button variant="contained" startIcon={<Save size={16} />} onClick={() => void handleSaveProfile()} sx={{ alignSelf: 'flex-start' }}>
                Save Profile Live
              </Button>
            </Stack>
          </Paper>
        )}

        {tab === 'projects' && (
          <Grid2 container spacing={3}>
            <Grid2 size={{ xs: 12, lg: 6 }}>
              <Stack spacing={1.5}>
                {safeProjects.map((p) => (
                  <Paper key={p.id} sx={{ p: 2 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                      <Box>
                        <Typography variant="subtitle1" fontWeight={700}>{p.title}</Typography>
                        <Typography variant="caption" color="text.secondary">{p.org} · {p.category}</Typography>
                      </Box>
                      <Stack direction="row" spacing={0.5}>
                        <Button
                          size="small"
                          onClick={() => {
                            setProjForm({
                              id: p.id, title: p.title, org: p.org, period: p.period,
                              category: p.category, tagline: p.tagline, impact: p.impact,
                              stack: p.stack, liveUrl: p.liveUrl, githubUrl: p.githubUrl, labRoute: p.labRoute,
                            });
                            setProjImpactText(p.impact.join('\n'));
                            setProjStackText(p.stack.join(', '));
                            setProjIsNew(false);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="small"
                          color="error"
                          aria-label={`Delete project ${p.title}`}
                          onClick={() =>
                            setConfirm({
                              title: `Delete "${p.title}"?`,
                              body: 'The project is removed from the site at once. This cannot be undone.',
                              confirmLabel: 'Delete project',
                              run: () => runAndReport(() => removeProject(p.id), `Deleted "${p.title}".`),
                            })
                          }
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </Button>
                      </Stack>
                    </Stack>
                  </Paper>
                ))}
              </Stack>
            </Grid2>
            <Grid2 size={{ xs: 12, lg: 6 }}>
              <Paper sx={{ p: 3 }}>
                <Stack spacing={1.8}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="h6">{projIsNew ? 'Add New Project' : `Edit: ${projForm.id}`}</Typography>
                    {!projIsNew && (
                      <Button size="small" startIcon={<Plus size={14} />} onClick={() => { setProjForm(EMPTY_PROJECT); setProjImpactText(''); setProjStackText(''); setProjIsNew(true); }}>
                        New
                      </Button>
                    )}
                  </Stack>
                  <TextField label="Slug ID (e.g. voice-v2)" size="small" disabled={!projIsNew} value={projForm.id} onChange={(e) => setProjForm({ ...projForm, id: e.target.value })} />
                  <TextField label="Title" size="small" value={projForm.title} onChange={(e) => setProjForm({ ...projForm, title: e.target.value })} />
                  <Grid2 container spacing={1.5}>
                    <Grid2 size={6}><TextField label="Org" fullWidth size="small" value={projForm.org} onChange={(e) => setProjForm({ ...projForm, org: e.target.value })} /></Grid2>
                    <Grid2 size={6}><TextField label="Category" fullWidth size="small" value={projForm.category} onChange={(e) => setProjForm({ ...projForm, category: e.target.value })} /></Grid2>
                  </Grid2>
                  <TextField label="Tagline" size="small" value={projForm.tagline} onChange={(e) => setProjForm({ ...projForm, tagline: e.target.value })} />
                  <TextField label="Impact Bullets (one per line)" multiline minRows={3} size="small" value={projImpactText} onChange={(e) => setProjImpactText(e.target.value)} />
                  <TextField label="Tech Stack (comma separated)" size="small" value={projStackText} onChange={(e) => setProjStackText(e.target.value)} />
                  <Grid2 container spacing={1.5}>
                    <Grid2 size={6}><TextField label="Live URL" fullWidth size="small" value={projForm.liveUrl ?? ''} onChange={(e) => setProjForm({ ...projForm, liveUrl: e.target.value })} /></Grid2>
                    <Grid2 size={6}><TextField label="GitHub URL" fullWidth size="small" value={projForm.githubUrl ?? ''} onChange={(e) => setProjForm({ ...projForm, githubUrl: e.target.value })} /></Grid2>
                  </Grid2>
                  <Button variant="contained" startIcon={<Save size={16} />} onClick={() => void handleSaveProject()}>
                    {projIsNew ? 'Create Project' : 'Update Project'}
                  </Button>
                </Stack>
              </Paper>
            </Grid2>
          </Grid2>
        )}

        {tab === 'experience' && (
          <Grid2 container spacing={3}>
            <Grid2 size={{ xs: 12, lg: 6 }}>
              <Stack spacing={1.5}>
                {safeExperiences.map((exp) => (
                  <Paper key={exp.id} sx={{ p: 2 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                      <Box>
                        <Typography variant="subtitle1" fontWeight={700}>{exp.role}</Typography>
                        <Typography variant="caption" color="text.secondary">{exp.company} · {exp.period}</Typography>
                      </Box>
                      <Stack direction="row" spacing={0.5}>
                        <Button
                          size="small"
                          onClick={() => {
                            setExpForm({ ...exp });
                            setExpBulletsText(exp.bullets.join('\n'));
                            setExpStackText(exp.stack.join(', '));
                            setExpIsNew(false);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="small"
                          color="error"
                          aria-label={`Delete experience ${exp.role}`}
                          onClick={() =>
                            setConfirm({
                              title: `Delete "${exp.role}"?`,
                              body: 'This job entry is removed from the site at once. This cannot be undone.',
                              confirmLabel: 'Delete experience',
                              run: () => runAndReport(() => removeExperience(exp.id), `Deleted "${exp.role}".`),
                            })
                          }
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </Button>
                      </Stack>
                    </Stack>
                  </Paper>
                ))}
              </Stack>
            </Grid2>
            <Grid2 size={{ xs: 12, lg: 6 }}>
              <Paper sx={{ p: 3 }}>
                <Stack spacing={1.8}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="h6">{expIsNew ? 'Add Experience' : `Edit: ${expForm.id}`}</Typography>
                    {!expIsNew && (
                      <Button size="small" startIcon={<Plus size={14} />} onClick={() => { setExpForm(EMPTY_EXP); setExpBulletsText(''); setExpStackText(''); setExpIsNew(true); }}>
                        New
                      </Button>
                    )}
                  </Stack>
                  <TextField label="ID (e.g. acme-ai)" size="small" disabled={!expIsNew} value={expForm.id} onChange={(e) => setExpForm({ ...expForm, id: e.target.value })} />
                  <TextField label="Role Title" size="small" value={expForm.role} onChange={(e) => setExpForm({ ...expForm, role: e.target.value })} />
                  <Grid2 container spacing={1.5}>
                    <Grid2 size={6}><TextField label="Company" fullWidth size="small" value={expForm.company} onChange={(e) => setExpForm({ ...expForm, company: e.target.value })} /></Grid2>
                    <Grid2 size={6}><TextField label="Period" fullWidth size="small" value={expForm.period} onChange={(e) => setExpForm({ ...expForm, period: e.target.value })} /></Grid2>
                  </Grid2>
                  <Grid2 container spacing={1.5} alignItems="center">
                    <Grid2 size={{ xs: 12, sm: 7 }}>
                      <TextField label="Location" fullWidth size="small" value={expForm.location} onChange={(e) => setExpForm({ ...expForm, location: e.target.value })} />
                    </Grid2>
                    <Grid2 size={{ xs: 12, sm: 5 }}>
                      <FormControlLabel
                        control={<Switch checked={expForm.current} onChange={(_, checked) => setExpForm({ ...expForm, current: checked })} />}
                        label="Current Role"
                      />
                    </Grid2>
                  </Grid2>
                  <TextField label="Summary" size="small" value={expForm.summary} onChange={(e) => setExpForm({ ...expForm, summary: e.target.value })} />
                  <TextField label="Bullets (one per line)" multiline minRows={3} size="small" value={expBulletsText} onChange={(e) => setExpBulletsText(e.target.value)} />
                  <TextField label="Stack (comma separated)" size="small" value={expStackText} onChange={(e) => setExpStackText(e.target.value)} />
                  <Button variant="contained" startIcon={<Save size={16} />} onClick={() => void handleSaveExp()}>
                    {expIsNew ? 'Create Role' : 'Update Role'}
                  </Button>
                </Stack>
              </Paper>
            </Grid2>
          </Grid2>
        )}

        {tab === 'audit' && (
          <Paper sx={{ p: 3 }}>
            <Stack spacing={2.5}>
              <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
                <Button variant="outlined" startIcon={<Download size={15} />} onClick={() => void handleDownloadBackup()}>
                  Download JSON Backup
                </Button>
                <Button
                  variant="outlined"
                  color="warning"
                  startIcon={<RotateCcw size={15} />}
                  onClick={() =>
                    setConfirm({
                      title: 'Reset everything to the resume defaults?',
                      body: 'Every edit made here (profile, projects and experience) is replaced by the built-in resume data. Download a backup first if you may want the edits back.',
                      confirmLabel: 'Reset everything',
                      run: () => runAndReport(resetStoreDefaults, 'Restored seeded resume defaults.'),
                    })
                  }
                >
                  Reset to Resume Defaults
                </Button>
              </Stack>
              <Stack spacing={1}>
                {safeAuditLog.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">No audit entries yet.</Typography>
                ) : (
                  safeAuditLog.map((entry) => (
                    <Box key={entry.id} sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Chip size="small" color="primary" label={entry.action} className="mono" />
                        <Typography variant="caption" className="mono">{entry.target}</Typography>
                        <Typography variant="caption" color="text.secondary">{entry.timestamp}</Typography>
                      </Stack>
                      {entry.detail && <Typography variant="caption" color="text.secondary">{entry.detail}</Typography>}
                    </Box>
                  ))
                )}
              </Stack>
            </Stack>
          </Paper>
        )}
      </Stack>
      <ConfirmDialog pending={confirm} onClose={() => setConfirm(null)} />
    </Container>
  );
}
