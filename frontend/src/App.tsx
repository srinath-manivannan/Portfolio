import { lazy, Suspense, useEffect, useMemo } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { whenIdle } from '@/shared/browser/whenIdle';
import { buildAppTheme } from '@/shared/theme/theme';
import { loadPortfolio } from '@/features/portfolio/portfolioSlice';
import HomePage from '@/features/portfolio/HomePage';
import { AppShell } from '@/shared/components/AppShell';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { LoadingPanel } from '@/shared/components/StateFeedback';

// The home page is part of the first load: most visits start there, and loading it as a
// separate file would add one more round trip before anything is shown.
// Every other page is fetched when it is opened.
const LabsPage = lazy(() => import('@/features/labs/LabsPage'));
const SystemsPage = lazy(() => import('@/features/systems/SystemsPage'));
const ExperiencePage = lazy(() => import('@/features/experience/ExperiencePage'));
const SecurityPage = lazy(() => import('@/features/security/SecurityPage'));
const MetricsPage = lazy(() => import('@/features/metrics/MetricsPage'));
const ContactPage = lazy(() => import('@/features/contact/ContactPage'));
const AdminLoginPage = lazy(() => import('@/features/admin/AdminLoginPage'));
const AdminDashboardPage = lazy(() => import('@/features/admin/AdminDashboardPage'));
const NotFoundPage = lazy(() => import('@/shared/components/NotFoundPage'));
import { AdminGuard } from '@/features/admin/AdminGuard';

/**
 * Set on <html> once the app is running in the page. Until then the home page is only the
 * HTML made at build time: it can be read, but its buttons do nothing yet. The browser tests
 * wait for this mark before they press anything.
 */
export const APP_READY_ATTR = 'data-app-ready';

/** Every page inside the shared shell. Needs a router around it (the app uses BrowserRouter). */
export function AppRoutes() {
  return (
    <AppShell>
      <Suspense fallback={<div style={{ padding: 32 }}><LoadingPanel rows={4} /></div>}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/labs" element={<Navigate to="/labs/search" replace />} />
          <Route path="/labs/:labId" element={<LabsPage />} />
          <Route path="/systems" element={<SystemsPage />} />
          <Route path="/experience" element={<ExperiencePage />} />
          <Route path="/security" element={<SecurityPage />} />
          <Route path="/metrics" element={<MetricsPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route
            path="/admin/dashboard"
            element={
              <AdminGuard>
                <AdminDashboardPage />
              </AdminGuard>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}

export function App() {
  const dispatch = useAppDispatch();
  const colorMode = useAppSelector((s) => s.ui.colorMode);
  const theme = useMemo(() => buildAppTheme(colorMode), [colorMode]);

  // The first screen is drawn from the data built into the bundle. The live copy (which
  // carries the owner's edits) and the API check are fetched once that screen has been
  // painted, so they do not compete with it for the network.
  useEffect(() => whenIdle(() => void dispatch(loadPortfolio())), [dispatch]);

  useEffect(() => {
    document.documentElement.setAttribute(APP_READY_ATTR, '');
    return () => document.documentElement.removeAttribute(APP_READY_ATTR);
  }, []);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ErrorBoundary fallbackTitle="Portfolio shell encountered an error">
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ErrorBoundary>
    </ThemeProvider>
  );
}

export default App;
