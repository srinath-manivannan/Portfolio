import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link as RouterLink, useLocation } from 'react-router';
import { Box, Button, Chip, Container, IconButton, Stack, Typography, useTheme } from '@mui/material';
import { Menu, Moon, Search, Sun } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { setCommandOpen, toggleColorMode } from '@/shared/state/uiSlice';
import { isNavItemActive, NAV_ITEMS } from '@/shared/components/navItems';
import { SiteFooter } from '@/shared/components/SiteFooter';
import { applyRouteMeta } from '@/shared/seo/routeTitles';
import { useRoleLensUrlSync } from '@/shared/state/useRoleLensUrlSync';
import type { BackendMode } from '@/shared/types/portfolio.types';
import styles from '@/shared/components/AppShell.module.css';

/** What the header chip says about where the demo answers come from. */
const STATUS_TEXT: Record<BackendMode, { label: string; detail: string }> = {
  live: { label: 'FASTAPI LIVE', detail: 'The demos are answered by the FastAPI server.' },
  checking: { label: 'CHECKING API', detail: 'Checking whether the FastAPI server answers.' },
  'in-browser': {
    label: 'RUNS IN BROWSER',
    detail: 'The FastAPI server was not reached. The demos run on a copy of the same engine in your browser.',
  },
};

// The search dialog and the phone menu are not needed to show a page, and they bring the text
// field, list, dialog and drawer code with them. They are fetched the first time they are
// asked for. Pointing at, touching or tabbing to their button starts the download, so the
// dialog is usually ready by the time the click arrives.
const loadSearchDialog = () => import('@/shared/components/CommandSearchDialog');
const loadMobileNav = () => import('@/shared/components/MobileNavDrawer');
const CommandSearchDialog = lazy(() => loadSearchDialog().then((module) => ({ default: module.CommandSearchDialog })));
const MobileNavDrawer = lazy(loadMobileNav);

/** Props that start a download as soon as the visitor shows they are about to press a button. */
const warmUpOn = (load: () => Promise<unknown>) => {
  const start = (): void => void load().catch(() => undefined);
  return { onPointerEnter: start, onTouchStart: start, onFocus: start };
};

/** True from the first time `value` is true. A dialog stays mounted after its first use. */
function useLatch(value: boolean): boolean {
  const [latched, setLatched] = useState(value);
  useEffect(() => {
    if (value) setLatched(true);
  }, [value]);
  return latched || value;
}

export function AppShell({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const [mobileOpen, setMobileOpen] = useState(false);

  const colorMode = useAppSelector((s) => s.ui.colorMode);
  const commandOpen = useAppSelector((s) => s.ui.commandOpen);
  const backendMode = useAppSelector((s) => s.portfolio.backendMode);
  const profile = useAppSelector((s) => s.portfolio.profile);
  const searchWanted = useLatch(commandOpen);
  const menuWanted = useLatch(mobileOpen);

  useRoleLensUrlSync();

  useEffect(() => {
    applyRouteMeta(location.pathname);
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

  const isActive = (to: string): boolean => isNavItemActive(to, location.pathname);

  const isDark = theme.palette.mode === 'dark';
  const status = STATUS_TEXT[backendMode];
  const statusLabel = status.label;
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
                <Typography variant="subtitle2" component="span" display="block" fontWeight={700} lineHeight={1.1}>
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
                {...warmUpOn(loadSearchDialog)}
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
                <span className="sr-only">Open the site search.</span>
                <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' }, fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                  Search site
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

              <Chip
                size="small"
                variant="outlined"
                label={
                  <Stack direction="row" spacing={0.75} alignItems="center">
                    <span className={styles.pulseDot} style={{ backgroundColor: statusColor }} />
                    {/* As wide as the longest of the three labels (15 letters), so the chip
                        keeps its width, and the search box beside it its place, when the label
                        changes. */}
                    <span className="mono" style={{ fontSize: '0.68rem', display: 'inline-block', minWidth: '15ch' }}>
                      {statusLabel}
                    </span>
                  </Stack>
                }
                role="status"
                title={status.detail}
                aria-label={`${statusLabel}. ${status.detail}`}
                sx={{ display: { xs: 'none', md: 'inline-flex' }, borderColor: 'divider' }}
              />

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
                {...warmUpOn(loadMobileNav)}
                aria-label="Open navigation menu"
                aria-haspopup="dialog"
                aria-expanded={mobileOpen}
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

      {menuWanted && (
        <Suspense fallback={null}>
          <MobileNavDrawer
            open={mobileOpen}
            onClose={() => setMobileOpen(false)}
            pathname={location.pathname}
            statusLabel={statusLabel}
            statusDetail={status.detail}
          />
        </Suspense>
      )}

      <Box component="main" id="main-content" className={styles.main}>
        {children}
      </Box>

      <SiteFooter profile={profile} />

      {searchWanted && (
        <Suspense fallback={null}>
          <CommandSearchDialog />
        </Suspense>
      )}
    </Box>
  );
}
