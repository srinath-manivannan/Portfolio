import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Box,
  Chip,
  Dialog,
  DialogContent,
  InputAdornment,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { ArrowRight, Search } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { setCommandOpen } from '@/shared/state/uiSlice';
import { runMultilingualSearch } from '@/features/search/searchService';
import { formatMs } from '@/shared/honesty/formatMs';
import type { SearchResponse } from '@/features/search/search.types';

const QUICK_ROUTES = [
  { title: 'Multilingual AI Search Lab', subtitle: 'English, Tamil & Tanglish · Hybrid Vector+BM25', route: '/labs/search' },
  { title: 'RAG Knowledge Engine & Failover', subtitle: 'OpenAI -> Gemini circuit breaker + Citations', route: '/labs/rag' },
  { title: 'Voice-to-Voice & Dictate Studio', subtitle: 'Web Speech STT + Barge-In + Tool Trace', route: '/labs/voice' },
  { title: '3D Warehouse Layout Planner', subtitle: 'Three.js Orbit + Fit Check + QR Labels', route: '/labs/warehouse' },
  { title: 'Document Auto-Fill & Ticket Classifier', subtitle: 'Uddlo TMS + Poorvika 2-tier triage', route: '/labs/extract' },
  { title: 'Systems & GitHub Archive', subtitle: 'Architecture blueprints + 12 public repos', route: '/systems' },
  { title: 'Security checks', subtitle: 'Live header check, API refusal tests, every rule with its test', route: '/security' },
  { title: 'Metrics and methods', subtitle: 'Every number, its baseline and its test size', route: '/metrics' },
];

export function CommandSearchDialog() {
  const open = useAppSelector((s) => s.ui.commandOpen);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [result, setResult] = useState<SearchResponse | null>(null);

  useEffect(() => {
    if (!open) return;
    if (!query.trim()) {
      setResult(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void runMultilingualSearch({ query, scope: 'all', limit: 6 }).then((res) => {
        if (!cancelled) {
          setResult(res);
        }
      });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query]);

  const handleClose = () => {
    dispatch(setCommandOpen(false));
    setQuery('');
    setResult(null);
  };

  const handleSelect = (route: string) => {
    handleClose();
    navigate(route);
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      fullWidth
      maxWidth="sm"
      // The name must sit on the element that has role="dialog" (the paper), or screen
      // readers announce an unnamed dialog.
      PaperProps={{ sx: { borderRadius: 3, overflow: 'hidden' }, 'aria-label': 'Search this site' }}
    >
      <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
        <TextField
          autoFocus
          fullWidth
          size="small"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search in English, தமிழ், or Tanglish (e.g. '20k kulla phone', 'uddlo')..."
          inputProps={{ 'aria-label': 'Search in English, Tamil or Tanglish' }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search size={18} />
              </InputAdornment>
            ),
          }}
        />
        {result && (
          <Stack direction="row" spacing={1} mt={1.2} flexWrap="wrap" useFlexGap>
            <Chip size="small" label={`lang: ${result.analysis.language}`} className="mono" />
            {result.analysis.maxBudgetInr && (
              <Chip
                size="small"
                color="primary"
                label={`max: ₹${result.analysis.maxBudgetInr.toLocaleString('en-IN')}`}
                className="mono"
              />
            )}
            <Chip size="small" variant="outlined" label={formatMs(result.totalMs)} className="mono" />
          </Stack>
        )}
      </Box>

      {/* Tells a screen reader how the search went, without moving the focus out of the box. */}
      <Box role="status" aria-live="polite" className="sr-only">
        {!query.trim()
          ? ''
          : result
            ? `${result.results.length} result${result.results.length === 1 ? '' : 's'}`
            : 'Searching'}
      </Box>

      <DialogContent sx={{ p: 1, maxHeight: 380 }}>
        {!query.trim() ? (
          <List dense aria-label="Quick links">
            {QUICK_ROUTES.map((item) => (
              <ListItem key={item.route} disablePadding>
                <ListItemButton onClick={() => handleSelect(item.route)} sx={{ borderRadius: 2 }}>
                  <ListItemText primary={item.title} secondary={item.subtitle} />
                  <ArrowRight size={15} aria-hidden="true" />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        ) : result && result.results.length > 0 ? (
          <List dense aria-label="Search results">
            {result.results.map((hit) => (
              <ListItem key={`${hit.kind}-${hit.id}`} disablePadding>
                <ListItemButton onClick={() => handleSelect(hit.route)} sx={{ borderRadius: 2 }}>
                  <ListItemText
                    primary={
                      <Stack direction="row" spacing={1} alignItems="center">
                        <span>{hit.title}</span>
                        {hit.priceInr && (
                          <Chip
                            size="small"
                            color="primary"
                            label={`₹${hit.priceInr.toLocaleString('en-IN')}`}
                          />
                        )}
                      </Stack>
                    }
                    secondary={`${hit.kind.toUpperCase()} · ${hit.subtitle} · score ${hit.score}`}
                  />
                  <ArrowRight size={15} aria-hidden="true" />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        ) : (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              {result ? 'No matches found. Try another keyword or language.' : 'Searching...'}
            </Typography>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
