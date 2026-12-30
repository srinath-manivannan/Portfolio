import { useEffect, useState, type ReactNode } from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import {
  Box,
  Button,
  Chip,
  Container,
  Drawer,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import { Menu, Moon, Search, Sun, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { setCommandOpen, toggleColorMode } from '@/shared/state/uiSlice';
import { CommandSearchDialog } from '@/shared/components/CommandSearchDialog';
import { titleForPath } from '@/shared/seo/routeTitles';
import { useRoleLensUrlSync } from '@/shared/state/useRoleLensUrlSync';
import styles from '@/shared/components/AppShell.module.css';

const NAV_ITEMS = [
  { label: 'Overview', to: '/' },
  { label: 'AI Labs', to: '/labs/search' },
  { label: 'Systems', to: '/systems' },
  { label: 'Experience', to: '/experience' },
  { label: 'Metrics', to: '/metrics' },
  { label: 'Security', to: '/security' },
  { label: 'Contact', to: '/contact' },
];

export function AppShell({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const [mobileOpen, setMobileOpen] = useState(false);

  const colorMode = useAppSelector((s) => s.ui.colorMode);
  const backendMode = useAppSelector((s) => s.portfolio.backendMode);
  const profile = useAppSelector((s) => s.portfolio.profile);

  useRoleLensUrlSync();

  useEffect(() => {
    document.title = titleForPath(location.pathname);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        dispatch(setCommandOpen(true));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatch]);

  const isActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    if (to.startsWith('/labs')) return location.pathname.startsWith('/labs');
    return location.pathname.startsWith(to);
  };

  const isDark = theme.palette.mode === 'dark';
  const statusLabel =
    backendMode === 'live'
      ? 'FASTAPI LIVE'
      : backendMode === 'checking'
        ? 'SYNCING'
        : 'EDGE DEMO';
  const statusColor = backendMode === 'live' ? '#10B981' : '#818CF8';

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Box
        component="header"
        className={styles.header}
        sx={{
          bgcolor: isDark ? 'rgba(7, 9, 13, 0.8)' : 'rgba(255, 255, 255, 0.82)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          boxShadow: isDark ? 'none' : '0 1px 0 rgba(15, 23, 42, 0.06), 0 8px 24px -16px rgba(15, 23, 42, 0.12)',
        }}
      >
        <Container maxWidth="xl">
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ height: 68 }}
          >
            <Stack
              component={RouterLink}
              to="/"
              direction="row"
              alignItems="center"
              spacing={1.2}
              sx={{ textDecoration: 'none', color: 'text.primary' }}
            >
              <Box
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: 2,
                  display: 'grid',
                  placeItems: 'center',
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  background: isDark
                    ? 'linear-gradient(135deg, #10B981 0%, #6366F1 100%)'
                    : 'linear-gradient(135deg, #059669 0%, #4F46E5 100%)',
                  color: isDark ? '#04120C' : '#FFFFFF',
                  boxShadow: isDark ? 'none' : '0 4px 14px -4px rgba(5, 150, 105, 0.5)',
                }}
              >
                SM
              </Box>
              <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
                <Typography variant="subtitle2" fontWeight={700} lineHeight={1.1}>
                  {profile.name}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem' }}
                >
                  FULL-STACK AI ENGINEER
                </Typography>
              </Box>
            </Stack>

            <Stack
              component="nav"
              aria-label="Primary navigation"
              direction="row"
              spacing={0.5}
              sx={{ display: { xs: 'none', lg: 'flex' } }}
            >
              {NAV_ITEMS.map((item) => {
                const active = isActive(item.to);
                return (
                  <Box
                    key={item.to}
                    component={RouterLink}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={styles.navLink}
                    sx={{
                      color: active ? (isDark ? 'primary.main' : 'primary.dark') : 'text.secondary',
                      bgcolor: active ? 'rgba(16, 185, 129, 0.1)' : 'transparent',
                      '&:hover': {
                        color: 'text.primary',
                        bgcolor: isDark
                          ? 'rgba(255,255,255,0.05)'
                          : 'rgba(15,23,42,0.05)',
                      },
                    }}
                  >
                    {item.label}
                  </Box>
                );
              })}
            </Stack>

            <Stack direction="row" spacing={1} alignItems="center">
              <Button
                variant="outlined"
                size="small"
                onClick={() => dispatch(setCommandOpen(true))}
                startIcon={<Search size={14} />}
                aria-keyshortcuts="Control+K Meta+K"
                sx={{
                  borderColor: 'divider',
                  color: 'text.secondary',
                  px: { xs: 0, sm: 1.5 },
                  height: 36,
                  minWidth: { xs: 36, sm: 168 },
                  justifyContent: { xs: 'center', sm: 'space-between' },
                  '& .MuiButton-startIcon': {
                    mr: { xs: 0, sm: 1 },
                  },
                }}
              >
                <span className="sr-only">Open the command search.</span>
                <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' }, fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                  Search AI...
                </Box>
                <Box
                  component="kbd"
                  sx={{
                    display: { xs: 'none', sm: 'inline-block' },
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.68rem',
                    px: 0.6,
                    py: 0.15,
                    borderRadius: 1,
                    border: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  ⌘K
                </Box>
              </Button>

              <Tooltip title="Active API runtime mode">
                <Chip
                  size="small"
                  variant="outlined"
                  label={
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <span
                        className={styles.pulseDot}
                        style={{ backgroundColor: statusColor }}
                      />
                      <span className="mono" style={{ fontSize: '0.68rem' }}>
                        {statusLabel}
                      </span>
                    </Stack>
                  }
                  sx={{ display: { xs: 'none', md: 'inline-flex' }, borderColor: 'divider' }}
                />
              </Tooltip>

              <IconButton
                size="small"
                onClick={() => dispatch(toggleColorMode())}
                aria-label={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 0.9 }}
              >
                {colorMode === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </IconButton>

              <IconButton
                size="small"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                sx={{
                  display: { xs: 'inline-flex', lg: 'none' },
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 2,
                  p: 0.9,
                }}
              >
                <Menu size={16} />
              </IconButton>
            </Stack>
          </Stack>
        </Container>
      </Box>

      <Drawer anchor="right" open={mobileOpen} onClose={() => setMobileOpen(false)}>
        <Box sx={{ width: 280, p: 2.5 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
            <Typography variant="subtitle1" fontWeight={700}>
              Navigation
            </Typography>
            <IconButton onClick={() => setMobileOpen(false)} aria-label="Close navigation menu">
              <X size={18} />
            </IconButton>
          </Stack>
          <Stack spacing={0.75}>
            {NAV_ITEMS.map((item) => (
              <Button
                key={item.to}
                component={RouterLink}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                variant={isActive(item.to) ? 'contained' : 'text'}
                sx={{ justifyContent: 'flex-start' }}
              >
                {item.label}
              </Button>
            ))}
          </Stack>
          <Chip
            size="small"
            variant="outlined"
            label={`Mode: ${statusLabel}`}
            sx={{ mt: 3, fontFamily: 'var(--font-mono)' }}
          />
        </Box>
      </Drawer>

      <Box component="main" id="main-content" className={styles.main}>
        {children}
      </Box>

      <Box
        component="footer"
        sx={{
          borderTop: '1px solid',
          borderColor: 'divider',
          py: 4,
          mt: 8,
        }}
      >
        <Container maxWidth="xl">
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            spacing={2}
          >
            <Box>
              <Typography variant="subtitle2" component="p" fontWeight={700}>
                {profile.name} · {profile.location}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Built with React, Strict TypeScript, MUI v6, Redux Toolkit, Three.js &amp; Python FastAPI · 217-Rule Compliant
              </Typography>
            </Box>
            <Stack direction="row" spacing={2}>
              <Typography
                component="a"
                href={profile.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="caption"
                color="text.secondary"
                sx={{ textDecoration: 'none', '&:hover': { color: 'primary.main' } }}
              >
                GitHub
              </Typography>
              <Typography
                component="a"
                href={profile.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="caption"
                color="text.secondary"
                sx={{ textDecoration: 'none', '&:hover': { color: 'primary.main' } }}
              >
                LinkedIn
              </Typography>
              <Typography
                component="a"
                href={profile.uddloUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="caption"
                color="text.secondary"
                sx={{ textDecoration: 'none', '&:hover': { color: 'primary.main' } }}
              >
                Uddlo TMS
              </Typography>
              <Typography
                component="a"
                href="/Srinath-Manivannan-Resume.pdf"
                target="_blank"
                rel="noopener noreferrer"
                variant="caption"
                color="text.secondary"
                sx={{ textDecoration: 'none', '&:hover': { color: 'primary.main' } }}
              >
                Resume (PDF)
              </Typography>
              <Typography
                component={RouterLink}
                to="/admin/login"
                variant="caption"
                color="text.secondary"
                sx={{ textDecoration: 'none', '&:hover': { color: 'primary.main' } }}
              >
                Owner Login
              </Typography>
            </Stack>
          </Stack>
        </Container>
      </Box>

      <CommandSearchDialog />
    </Box>
  );
}
