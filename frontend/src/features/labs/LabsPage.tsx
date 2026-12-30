import { lazy, Suspense } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Box, Container, Paper, Stack, Tab, Tabs, Typography } from '@mui/material';
import { Box as BoxIcon, Database, FileText, Mic, Search } from 'lucide-react';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { LoadingPanel } from '@/shared/components/StateFeedback';
import { HonestyLegend } from '@/shared/honesty/HonestyLegend';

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

  const active = TABS.some((t) => t.id === labId) ? (labId as string) : 'search';

  return (
    <Container maxWidth="xl" sx={{ py: 5 }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="caption" className="mono" color="primary.main">
            INTERACTIVE DEMOS
          </Typography>
          <Typography variant="h2" component="h1" sx={{ fontSize: { xs: '1.9rem', md: '2.6rem' }, mt: 0.5 }}>
            Interactive Engineering Labs
          </Typography>
          <Typography variant="body1" color="text.secondary" maxWidth={720} mt={0.8}>
            Try multilingual search, RAG retrieval with failover logic, a voice turn with barge-in, 3D warehouse planning and document extraction.
          </Typography>
        </Box>

        <HonestyLegend />

        <Paper sx={{ px: 1.5, py: 0.5 }}>
          <Tabs
            value={active}
            onChange={(_, val: string) => navigate(`/labs/${val}`)}
            variant="scrollable"
            scrollButtons="auto"
            aria-label="Interactive AI labs"
          >
            {TABS.map((t) => (
              <Tab
                key={t.id}
                value={t.id}
                label={t.label}
                icon={t.icon}
                iconPosition="start"
                sx={{ minHeight: 52 }}
              />
            ))}
          </Tabs>
        </Paper>

        <ErrorBoundary fallbackTitle="Lab module failed to render">
          <Suspense fallback={<LoadingPanel rows={4} />}>
            {active === 'search' && <SearchLab />}
            {active === 'rag' && <RagLab />}
            {active === 'voice' && <VoiceLab />}
            {active === 'warehouse' && <WarehouseLab />}
            {active === 'extract' && <ExtractLab />}
          </Suspense>
        </ErrorBoundary>
      </Stack>
    </Container>
  );
}
