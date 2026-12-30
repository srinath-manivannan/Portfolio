import { useEffect } from 'react';
import { Link as RouterLink } from 'react-router';
import {
  Box,
  Button,
  Chip,
  Grid2,
  InputAdornment,
  LinearProgress,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { ArrowRight, Search, Sparkles } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { executeSearch, setSearchQuery, setSearchScope } from '@/features/search/searchSlice';
import { EmptyPanel, ErrorPanel, LoadingPanel } from '@/shared/components/StateFeedback';
import { RunModeChip } from '@/shared/honesty/RunModeChip';
import { formatMs } from '@/shared/honesty/formatMs';

const PRESETS: Array<{ label: string; query: string; scope: 'catalog' | 'portfolio' | 'all' }> = [
  { label: 'Tanglish · 20k 5G', query: '20k kulla best 5g phone', scope: 'catalog' },
  { label: 'Tamil · ₹35k Laptop', query: '₹35,000 கீழ் லேப்டாப்', scope: 'catalog' },
  { label: 'EN · Gaming', query: 'gaming phone under 25000', scope: 'catalog' },
  { label: 'Portfolio · Voice', query: 'voice agent latency tests', scope: 'portfolio' },
  { label: 'Portfolio · Uddlo', query: 'uddlo stripe rbac', scope: 'portfolio' },
];

export default function SearchLab() {
  const dispatch = useAppDispatch();
  const { query, scope, response, status, error } = useAppSelector((s) => s.search);

  useEffect(() => {
    if (!response && status === 'idle') {
      void dispatch(executeSearch({ query, scope, limit: 8 }));
    }
  }, [dispatch, query, scope, response, status]);

  const handleRun = (nextQuery = query, nextScope = scope) => {
    if (!nextQuery.trim()) return;
    void dispatch(executeSearch({ query: nextQuery, scope: nextScope, limit: 8 }));
  };

  return (
    <Stack spacing={3}>
      <Paper sx={{ p: 3 }}>
        <Stack spacing={2.2}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            spacing={1.5}
          >
            <Box>
              <Typography variant="h5" component="h2">Multilingual Product Search</Typography>
              <Typography variant="body2" color="text.secondary">
                English, Tamil (தமிழ்) &amp; Tanglish normalization → rule-based entity and budget extraction → BM25 + vector cosine ranking over a small sample catalogue. The production system uses GLiNER, an LLM and Typesense.
              </Typography>
            </Box>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={scope}
              onChange={(_, val: 'catalog' | 'portfolio' | 'all' | null) => {
                if (!val) return;
                dispatch(setSearchScope(val));
                handleRun(query, val);
              }}
            >
              <ToggleButton value="catalog">Retail Catalog</ToggleButton>
              <ToggleButton value="portfolio">Portfolio</ToggleButton>
              <ToggleButton value="all">All</ToggleButton>
            </ToggleButtonGroup>
          </Stack>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              fullWidth
              size="small"
              value={query}
              onChange={(e) => dispatch(setSearchQuery(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRun();
              }}
              placeholder="Try: '20k kulla best 5g phone' or '₹35,000 கீழ் லேப்டாப்'..."
              inputProps={{ 'aria-label': 'Search query in English, Tamil or Tanglish' }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={18} />
                  </InputAdornment>
                ),
              }}
            />
            <Button
              variant="contained"
              onClick={() => handleRun()}
              disabled={status === 'loading'}
              startIcon={<Sparkles size={16} />}
              sx={{ minWidth: 148, whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              Run Search
            </Button>
          </Stack>

          <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap>
            {PRESETS.map((preset) => (
              <Chip
                key={preset.label}
                label={preset.label}
                size="small"
                clickable
                variant="outlined"
                onClick={() => {
                  dispatch(setSearchQuery(preset.query));
                  dispatch(setSearchScope(preset.scope));
                  handleRun(preset.query, preset.scope);
                }}
              />
            ))}
          </Stack>
        </Stack>
      </Paper>

      {status === 'loading' && <LoadingPanel rows={3} />}
      {status === 'failed' && error && <ErrorPanel message={error} onRetry={() => handleRun()} />}

      {response && (
        <Grid2 container spacing={2.5}>
          <Grid2 size={{ xs: 12, lg: 4 }}>
            <Paper sx={{ p: 2.5, height: '100%' }}>
              <Stack spacing={2}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography variant="subtitle2" component="h3" fontWeight={700}>
                    Query Pipeline Inspector
                  </Typography>
                  <Chip size="small" color="primary" label={`${formatMs(response.totalMs)} · measured`} className="mono" />
                </Stack>
                <Box>
                  <RunModeChip servedBy={response.servedBy} />
                </Box>

                <Box>
                  <Typography variant="caption" color="text.secondary" className="mono">
                    DETECTED LANGUAGE &amp; NORMALIZATION
                  </Typography>
                  <Stack direction="row" spacing={1} mt={0.8} flexWrap="wrap" useFlexGap>
                    <Chip size="small" label={`lang: ${response.analysis.language}`} className="mono" />
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`filtered out: ${response.analysis.filteredOutByBudget}`}
                      className="mono"
                    />
                  </Stack>
                  <Typography variant="caption" className="mono" color="text.secondary" display="block" mt={1}>
                    → “{response.analysis.normalizedQuery}”
                  </Typography>
                </Box>

                <Box>
                  <Typography variant="caption" color="text.secondary" className="mono">
                    ENTITIES FOUND BY RULES · GLiNER AT WORK
                  </Typography>
                  <Stack direction="row" spacing={0.75} mt={0.8} flexWrap="wrap" useFlexGap>
                    {response.analysis.entities.length > 0 ? (
                      response.analysis.entities.map((ent, idx) => (
                        <Chip
                          key={`${ent.label}-${idx}`}
                          size="small"
                          color={ent.label.includes('BUDGET') ? 'primary' : 'secondary'}
                          label={`${ent.label}: ${ent.value}`}
                          className="mono"
                        />
                      ))
                    ) : (
                      <Typography variant="caption" color="text.secondary">
                        No budget, brand or category found in the query. Ranked by BM25 and
                        hashed-vector similarity only.
                      </Typography>
                    )}
                  </Stack>
                </Box>

                <Box>
                  <Typography variant="caption" color="text.secondary" className="mono">
                    STAGE TIMINGS
                  </Typography>
                  <Stack spacing={1} mt={1}>
                    {response.pipelineTimings.map((t) => (
                      <Stack key={t.stage} direction="row" justifyContent="space-between">
                        <Typography variant="caption" color="text.secondary">
                          {t.stage}
                        </Typography>
                        <Typography variant="caption" className="mono" color="primary.main">
                          {formatMs(t.ms)}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>
                </Box>
              </Stack>
            </Paper>
          </Grid2>

          <Grid2 size={{ xs: 12, lg: 8 }}>
            {response.results.length === 0 ? (
              response.analysis.filteredOutByBudget > 0 ? (
                <EmptyPanel
                  title="Nothing fits that budget"
                  subtitle={`${response.analysis.filteredOutByBudget} matching item${
                    response.analysis.filteredOutByBudget === 1 ? ' costs' : 's cost'
                  } more. Try a higher budget.`}
                />
              ) : (
                <EmptyPanel
                  title="No matching items"
                  subtitle="Nothing scored high enough to show. Try other words, or switch the scope."
                />
              )
            ) : (
              <Grid2 container spacing={2}>
                {response.results.map((item) => (
                  <Grid2 key={`${item.kind}-${item.id}`} size={{ xs: 12, sm: 6 }}>
                    <Paper sx={{ p: 2.3, height: '100%' }}>
                      <Stack spacing={1.2}>
                        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                          <Box>
                            <Typography variant="subtitle1" component="h3" fontWeight={700} lineHeight={1.25}>
                              {item.title}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {item.subtitle}
                            </Typography>
                          </Box>
                          {item.priceInr !== undefined && (
                            <Chip
                              size="small"
                              color="primary"
                              label={`₹${item.priceInr.toLocaleString('en-IN')}`}
                              className="mono"
                            />
                          )}
                        </Stack>
                        {item.summary && (
                          <Typography variant="body2" color="text.secondary">
                            {item.summary}
                          </Typography>
                        )}
                        <Box>
                          <Stack direction="row" justifyContent="space-between" mb={0.4}>
                            <Typography variant="caption" className="mono" color="text.secondary">
                              Hybrid {item.score.toFixed(2)} (BM25 {item.bm25Score.toFixed(2)} · Vec {item.vectorScore.toFixed(2)})
                            </Typography>
                          </Stack>
                          <LinearProgress
                            variant="determinate"
                            aria-label={`Match score of ${item.title}`}
                            value={Math.min(100, Math.round(item.score * 100))}
                            sx={{ height: 5, borderRadius: 4 }}
                          />
                        </Box>
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                            {item.tags.slice(0, 3).map((tag) => (
                              <Chip key={tag} label={tag} size="small" variant="outlined" sx={{ fontSize: '0.68rem' }} />
                            ))}
                          </Stack>
                          {item.kind !== 'product' && (
                            <Button component={RouterLink} to={item.route} size="small" endIcon={<ArrowRight size={13} />}>
                              Open
                            </Button>
                          )}
                        </Stack>
                      </Stack>
                    </Paper>
                  </Grid2>
                ))}
              </Grid2>
            )}
          </Grid2>
        </Grid2>
      )}
    </Stack>
  );
}
