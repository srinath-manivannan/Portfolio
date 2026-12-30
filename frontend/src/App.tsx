import { lazy, Suspense, useEffect, useMemo } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { buildAppTheme } from '@/shared/theme/theme';
import { loadPortfolio } from '@/features/portfolio/portfolioSlice';
import { AppShell } from '@/shared/components/AppShell';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { LoadingPanel } from '@/shared/components/StateFeedback';

const HomePage = lazy(() => import('@/features/portfolio/HomePage'));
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

  useEffect(() => {
    void dispatch(loadPortfolio());
  }, [dispatch]);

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
