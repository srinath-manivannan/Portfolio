import { Fragment } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Chip,
  Grid2,
  Link,
  Paper,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { ChevronDown, ExternalLink, FileCode2, FlaskConical, ListChecks } from 'lucide-react';
import { BUILD_COMMIT, REPO_URL, repoFileUrl } from './buildInfo';
import { CHECK_AREAS, SECURITY_CHECKS, type SecurityCheck } from './securityChecks';

/** Read by screen readers, not shown. Sizes are strings: a bare 1 would mean "100%" here. */
const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  margin: '-1px',
  padding: 0,
  border: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;

/** Text that may wrap after each `mark` (a slash or an underscore), never in the middle of a name. */
function Breakable({ text, mark }: { text: string; mark: '/' | '_' }) {
  const parts = text.split(mark);
  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={`${index}-${part}`}>
          {part}
          {index < parts.length - 1 && (
            <>
              {mark}
              <wbr />
            </>
          )}
        </Fragment>
      ))}
    </>
  );
}

function FileLink({ path, label, icon }: { path: string; label: string; icon: JSX.Element }) {
  return (
    <Stack direction="row" spacing={0.8} alignItems="flex-start">
      <Box sx={{ color: 'text.secondary', display: 'flex', mt: 0.35 }}>{icon}</Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="caption" color="text.secondary" display="block" lineHeight={1.3}>
          {label}
        </Typography>
        <Link
          href={repoFileUrl(path)}
          target="_blank"
          rel="noopener noreferrer"
          underline="hover"
          className="mono"
          sx={{ fontSize: '0.74rem', overflowWrap: 'anywhere', fontWeight: 600 }}
        >
          <Breakable text={path} mark="/" />
          <Box component="span" sx={{ display: 'inline-flex', ml: 0.4, verticalAlign: 'middle' }}>
            <ExternalLink size={11} aria-hidden="true" />
          </Box>
          <Box component="span" sx={visuallyHidden}>
            {' '}
            (opens GitHub in a new tab)
          </Box>
        </Link>
      </Box>
    </Stack>
  );
}


function CheckRow({ check }: { check: SecurityCheck }) {
  return (
    <Grid2
      container
      component="li"
      columnSpacing={3}
      rowSpacing={1}
      sx={{ py: 1.5, borderTop: '1px solid', borderColor: 'divider', listStyle: 'none' }}
      data-testid={`check-${check.id}`}
    >
      <Grid2 size={{ xs: 12, md: 4 }}>
        <Typography variant="body2" fontWeight={600} lineHeight={1.5}>
          {check.claim}
        </Typography>
      </Grid2>
      <Grid2 size={{ xs: 12, sm: 6, md: 4 }}>
        <FileLink path={check.enforcedIn} label="Rule set in" icon={<FileCode2 size={14} aria-hidden="true" />} />
      </Grid2>
      <Grid2 size={{ xs: 12, sm: 6, md: 4 }}>
        <FileLink path={check.checkedBy} label="Checked by" icon={<FlaskConical size={14} aria-hidden="true" />} />
        <Typography
          variant="caption"
          color="text.secondary"
          className="mono"
          display="block"
          sx={{ pl: 2.8, mt: 0.3, overflowWrap: 'anywhere', fontSize: '0.7rem' }}
        >
          <Breakable text={check.test} mark="_" />
        </Typography>
      </Grid2>
    </Grid2>
  );
}

/** Every rule the site claims, with the file that sets it and the test that fails when it breaks. */
export function ChecksLedger() {
  const theme = useTheme();
  // On a laptop every group is open. On a phone only the first one is, so the page stays short.
  const wide = useMediaQuery(theme.breakpoints.up('md'), { noSsr: true });

  return (
    <Paper component="section" aria-labelledby="ledger-title" sx={{ p: { xs: 2.2, md: 3 } }}>
      <Stack direction="row" spacing={1.2} alignItems="center" mb={0.5}>
        <Box sx={{ color: 'primary.main', display: 'flex' }}>
          <ListChecks size={20} aria-hidden="true" />
        </Box>
        <Typography id="ledger-title" variant="h5" component="h2">
          {SECURITY_CHECKS.length} rules, each with its test
        </Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary" maxWidth={820}>
        Each row names the file that sets the rule and the test that fails when the rule is
        broken. One more test opens both files for every row, so a row cannot stay here after
        its rule or its test is gone.{' '}
        {BUILD_COMMIT ? (
          <>
            The links open the files at commit{' '}
            {/* Inside a sentence a link must not be told apart by colour alone, so it is always underlined. */}
            <Link
              href={`${REPO_URL}/commit/${BUILD_COMMIT}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mono"
              underline="always"
            >
              {BUILD_COMMIT.slice(0, 7)}
              <Box component="span" sx={visuallyHidden}>
                {' '}
                (opens GitHub in a new tab)
              </Box>
            </Link>
            , the one this page was built from.
          </>
        ) : (
          'The links open the files on the main branch.'
        )}
      </Typography>

      <Box mt={2}>
        {CHECK_AREAS.map((area, index) => {
          const rows = SECURITY_CHECKS.filter((check) => check.area === area);
          const slug = area.toLowerCase().replace(/\s+/g, '-');
          return (
            <Accordion
              key={area}
              defaultExpanded={wide || index === 0}
              disableGutters
              elevation={0}
              square
              sx={{
                bgcolor: 'transparent',
                backgroundImage: 'none',
                boxShadow: 'none',
                border: 0,
                borderTop: '1px solid',
                borderColor: 'divider',
                borderRadius: 0,
                '&::before': { display: 'none' },
              }}
            >
              <AccordionSummary
                expandIcon={<ChevronDown size={18} aria-hidden="true" />}
                aria-controls={`ledger-${slug}-rules`}
                id={`ledger-${slug}`}
                sx={{ px: 0, minHeight: 52 }}
              >
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="subtitle1" component="span" fontWeight={700}>
                    {area}
                  </Typography>
                  <Chip
                    size="small"
                    variant="outlined"
                    className="mono"
                    label={rows.length === 1 ? '1 rule' : `${rows.length} rules`}
                  />
                </Stack>
              </AccordionSummary>
              <AccordionDetails id={`ledger-${slug}-rules`} sx={{ p: 0 }}>
                <Box component="ul" sx={{ p: 0, m: 0 }}>
                  {rows.map((check) => (
                    <CheckRow key={check.id} check={check} />
                  ))}
                </Box>
              </AccordionDetails>
            </Accordion>
          );
        })}
      </Box>
    </Paper>
  );
}
