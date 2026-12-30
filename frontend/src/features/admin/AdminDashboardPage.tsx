import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Alert, Box, Button, Container, Paper, Stack, Tab, Tabs, Typography } from '@mui/material';
import { LogOut } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { loadAuditLog, signOutOwner } from '@/features/admin/adminSlice';
import { exportStoreBackup, extractAdminError } from '@/features/admin/adminService';
import { ConfirmDialog, type PendingConfirm } from '@/features/admin/ConfirmDialog';
import { AuditTab } from '@/features/admin/dashboard/AuditTab';
import { ExperienceTab } from '@/features/admin/dashboard/ExperienceTab';
import type { OwnerActions } from '@/features/admin/dashboard/ownerActions';
import { ProfileTab } from '@/features/admin/dashboard/ProfileTab';
import { ProjectsTab } from '@/features/admin/dashboard/ProjectsTab';
import { loadPortfolio } from '@/features/portfolio/portfolioSlice';
import { downloadTextFile } from '@/shared/browser/downloadTextFile';

type DashboardTab = 'profile' | 'projects' | 'experience' | 'audit';

interface Notice {
  severity: 'success' | 'error';
  text: string;
}

const STORAGE_WARNING = {
  temporary:
    'This server keeps edits in temporary storage. They disappear when the server instance is replaced, and other instances do not see them. This is how Vercel works. Download a backup after editing.',
  memory:
    'This server cannot write to disk. Edits live in memory only and disappear when the server restarts. Download a backup after editing.',
} as const;

/** The owner's editor: four tabs that change the site's text without a new deployment. */
export default function AdminDashboardPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { email, auditLog, storage } = useAppSelector((s) => s.admin);
  const { profile, projects, experiences } = useAppSelector((s) => s.portfolio);

  const [tab, setTab] = useState<DashboardTab>('profile');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null);

  const safeProjects = projects ?? [];
  const safeExperiences = experiences ?? [];

  useEffect(() => {
    void dispatch(loadAuditLog());
  }, [dispatch]);

  const actions: OwnerActions = {
    run: async (request, done) => {
      setNotice(null);
      try {
        await request();
        await dispatch(loadPortfolio());
        await dispatch(loadAuditLog());
        setNotice({ severity: 'success', text: done });
        return true;
      } catch (err) {
        setNotice({ severity: 'error', text: extractAdminError(err) });
        return false;
      }
    },
    confirm: setConfirm,
  };

  const handleDownloadBackup = async (): Promise<void> => {
    try {
      const data = await exportStoreBackup();
      downloadTextFile('srinath-portfolio-backup.json', JSON.stringify(data, null, 2), 'application/json');
    } catch (err) {
      setNotice({ severity: 'error', text: extractAdminError(err) });
    }
  };

  const handleLogout = async (): Promise<void> => {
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
            <Typography variant="caption" component="p" className="mono" color="primary.main">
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

        {(storage === 'temporary' || storage === 'memory') && <Alert severity="warning">{STORAGE_WARNING[storage]}</Alert>}

        {notice && <Alert severity={notice.severity}>{notice.text}</Alert>}

        <Paper sx={{ px: 1.5 }}>
          <Tabs
            value={tab}
            onChange={(_, value: DashboardTab) => setTab(value)}
            variant="scrollable"
            scrollButtons="auto"
            aria-label="Owner editor sections"
          >
            <Tab value="profile" label="Profile" id="owner-tab-profile" aria-controls="owner-panel" />
            <Tab value="projects" label={`Projects (${safeProjects.length})`} id="owner-tab-projects" aria-controls="owner-panel" />
            <Tab value="experience" label={`Experience (${safeExperiences.length})`} id="owner-tab-experience" aria-controls="owner-panel" />
            <Tab value="audit" label="Audit & Backup" id="owner-tab-audit" aria-controls="owner-panel" />
          </Tabs>
        </Paper>

        <Box role="tabpanel" id="owner-panel" aria-labelledby={`owner-tab-${tab}`}>
          {tab === 'profile' && <ProfileTab profile={profile} actions={actions} />}
          {tab === 'projects' && <ProjectsTab projects={safeProjects} actions={actions} />}
          {tab === 'experience' && <ExperienceTab experiences={safeExperiences} actions={actions} />}
          {tab === 'audit' && (
            <AuditTab auditLog={auditLog ?? []} actions={actions} onDownloadBackup={() => void handleDownloadBackup()} />
          )}
        </Box>
      </Stack>
      <ConfirmDialog pending={confirm} onClose={() => setConfirm(null)} />
    </Container>
  );
}
