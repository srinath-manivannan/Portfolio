import { lazy, Suspense } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { Box, Container, Paper, Stack, Tab, Tabs } from '@mui/material';
import { Box as BoxIcon, Database, FileText, Mic, Search } from 'lucide-react';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { LoadingPanel } from '@/shared/components/StateFeedback';
import { HonestyLegend } from '@/shared/honesty/HonestyLegend';
import { PageHeader } from '@/shared/components/PageHeader';

const SearchLab = lazy(() => import('@/features/search/SearchLab'));
const RagLab = lazy(() => import('@/features/rag/RagLab'));
const VoiceLab = lazy(() => import('@/features/voice/VoiceLab'));
const WarehouseLab = lazy(() => import('@/features/warehouse/WarehouseLab'));
const ExtractLab = lazy(() => import('@/features/extract/ExtractLab'));

const TABS = [
  { id: 'search', label: 'AI Search', icon: <Search size={16} /> },
  { id: 'rag', label: 'RAG & Failover', icon: <Database size={16} /> },
  { id: 'voice', label: 'Voice & Dictate', icon: <Mic size={16} /> },
  { id: 'warehouse', label: '3D Warehouse', icon: <BoxIcon size={16} /> },
  { id: 'extract', label: 'Extract & Triage', icon: <FileText size={16} /> },
] as const;

export default function LabsPage() {
  const { labId } = useParams<{ labId: string }>();
  const navigate = useNavigate();

  const active = TABS.find((t) => t.id === labId)?.id;
  // A demo name that does not exist goes to the first demo, and the address is corrected,
  // so each demo has exactly one address.
  if (!active) {
    return <Navigate to="/labs/search" replace />;
  }

  return (
    <Container maxWidth="xl" sx={{ py: 5 }}>
      <Stack spacing={3}>
        <PageHeader eyebrow="INTERACTIVE DEMOS" title="Interactive Engineering Labs">
          Five small rebuilds of systems I built: multilingual search, RAG retrieval with failover logic, a voice
          turn with barge-in, a warehouse layout planner and document extraction.
        </PageHeader>

        <HonestyLegend />

        <Paper sx={{ px: 1.5, py: 0.5 }}>
          <Tabs
            value={active}
            onChange={(_, val: string) => navigate(`/labs/${val}`)}
            variant="scrollable"
            scrollButtons="auto"
            allowScrollButtonsMobile
            aria-label="Interactive AI labs"
          >
            {TABS.map((t) => (
              <Tab
                key={t.id}
                value={t.id}
                label={t.label}
                icon={t.icon}
                iconPosition="start"
                id={`lab-tab-${t.id}`}
                aria-controls="lab-panel"
                sx={{ minHeight: 52 }}
              />
            ))}
          </Tabs>
        </Paper>

        <Box role="tabpanel" id="lab-panel" aria-labelledby={`lab-tab-${active}`}>
          <ErrorBoundary key={active} fallbackTitle="This demo could not be shown">
            <Suspense fallback={<LoadingPanel rows={4} />}>
              {active === 'search' && <SearchLab />}
              {active === 'rag' && <RagLab />}
              {active === 'voice' && <VoiceLab />}
              {active === 'warehouse' && <WarehouseLab />}
              {active === 'extract' && <ExtractLab />}
            </Suspense>
          </ErrorBoundary>
        </Box>
      </Stack>
    </Container>
  );
}
