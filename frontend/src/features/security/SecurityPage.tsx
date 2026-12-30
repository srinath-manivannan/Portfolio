import { Box, Container, Paper, Stack, Typography } from '@mui/material';
import { AlertTriangle } from 'lucide-react';
import { ApiPanel } from './ApiPanel';
import { ChecksLedger } from './ChecksLedger';
import { LiveChecksPanel } from './LiveChecksPanel';
import { KNOWN_LIMITS, SECURITY_CHECKS } from './securityChecks';

export default function SecurityPage() {
  return (
    <Container maxWidth="lg" sx={{ py: 5 }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="caption" className="mono" color="primary.main">
            SECURITY AND ENGINEERING CHECKS
          </Typography>
          <Typography
            variant="h2"
            component="h1"
            sx={{ fontSize: { xs: '1.9rem', md: '2.6rem' }, mt: 0.5 }}
          >
            What this site enforces, and how to check it
          </Typography>
          <Typography variant="body1" color="text.secondary" maxWidth={780} mt={0.8}>
            The first box is measured in your browser as you read. The second lets you send bad
            requests to the API and see it refuse them. Then come {SECURITY_CHECKS.length} rules,
            each tied to the code that sets it and the test that guards it. The last box says
            what is not covered.
          </Typography>
        </Box>

        <LiveChecksPanel />
        <ApiPanel />
        <ChecksLedger />

        <Paper component="section" aria-labelledby="limits-title" sx={{ p: { xs: 2.2, md: 3 } }}>
          <Stack direction="row" spacing={1.2} alignItems="center" mb={1}>
            <Box sx={{ color: 'warning.main', display: 'flex' }}>
              <AlertTriangle size={20} aria-hidden="true" />
            </Box>
            <Typography id="limits-title" variant="h5" component="h2">
              What is not covered
            </Typography>
          </Stack>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {KNOWN_LIMITS.map((limit) => (
              <Typography key={limit} component="li" variant="body2" color="text.secondary" sx={{ py: 0.4 }} lineHeight={1.6}>
                {limit}
              </Typography>
            ))}
          </Box>
        </Paper>
      </Stack>
    </Container>
  );
}
