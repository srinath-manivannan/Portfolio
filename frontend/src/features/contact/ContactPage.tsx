import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Grid2,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Check, Copy, Github, Linkedin, Mail, Phone, Printer, Send } from 'lucide-react';
import { useAppSelector } from '@/app/hooks';
import { API_ENDPOINTS } from '@/shared/api/endpoints';
import { ensureBackendChecked, isStaticDemoMode, queuedPost } from '@/shared/api/httpClient';

const ROLE_TRACKS = [
  'AI Engineer / LLM Dev',
  'AI Full-Stack Engineer',
  'Forward Deployed Engineer (FDE)',
  'MERN / Backend Engineer',
  'Frontend Engineer',
  'Freelance / Advisory',
] as const;

const inquirySchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  company: z.string().trim().max(120).optional(),
  roleTrack: z.enum(ROLE_TRACKS),
  message: z.string().trim().min(10, 'Please include at least 10 characters.'),
});

export default function ContactPage() {
  const profile = useAppSelector((s) => s.portfolio.profile);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [roleTrack, setRoleTrack] = useState<(typeof ROLE_TRACKS)[number]>('AI Full-Stack Engineer');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const handleCopy = (label: string, val: string) => {
    void navigator.clipboard?.writeText(val);
    setCopied(label);
    window.setTimeout(() => setCopied(null), 1800);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setReceipt(null);

    const parsed = inquirySchema.safeParse({ name, email, company, roleTrack, message });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid inquiry fields.');
      return;
    }

    setSubmitting(true);
    try {
      if (isStaticDemoMode() || !(await ensureBackendChecked())) {
        // Skip network POST in static Edge Demo mode to avoid 404/405 console noise (Rule 56)
        setReceipt(
          `Draft saved locally on screen. Backend API is currently in static Edge Demo mode — reach me directly at ${profile.email} or ${profile.phone}.`,
        );
        return;
      }
      const resp = await queuedPost<
        typeof parsed.data,
        { receiptId: string; message: string }
      >(API_ENDPOINTS.contact.inquiry, parsed.data);
      setReceipt(resp.data.message);
      setName('');
      setEmail('');
      setCompany('');
      setMessage('');
    } catch {
      // Preserve form draft on network failure (Rule 56) + give clean direct contact fallback
      setReceipt(
        `Draft saved locally on screen. Backend API is currently in static demo mode — reach me directly at ${profile.email} or ${profile.phone}.`,
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container maxWidth="xl" sx={{ py: 5 }}>
      <Stack spacing={4}>
        <Box>
          <Typography variant="caption" className="mono" color="primary.main">
            RECRUITER &amp; FOUNDER FAST-TRACK
          </Typography>
          <Typography variant="h2" sx={{ fontSize: { xs: '1.9rem', md: '2.6rem' }, mt: 0.5 }}>
            Let&apos;s build production AI together.
          </Typography>
          <Typography variant="body1" color="text.secondary" maxWidth={680} mt={0.8}>
            {profile.availability}. Fast responses within 24 hours (IST).
          </Typography>
        </Box>

        <Grid2 container spacing={3}>
          <Grid2 size={{ xs: 12, md: 5 }}>
            <Paper sx={{ p: 3, height: '100%' }}>
              <Stack spacing={2.2}>
                <Typography variant="h6">Direct Contact</Typography>

                <Stack spacing={1.2}>
                  <Button
                    variant="outlined"
                    fullWidth
                    sx={{ justifyContent: 'space-between', borderColor: 'divider' }}
                    startIcon={<Mail size={16} />}
                    endIcon={copied === 'email' ? <Check size={14} /> : <Copy size={14} />}
                    onClick={() => handleCopy('email', profile.email)}
                  >
                    {profile.email}
                  </Button>
                  <Button
                    variant="outlined"
                    fullWidth
                    sx={{ justifyContent: 'space-between', borderColor: 'divider' }}
                    startIcon={<Phone size={16} />}
                    endIcon={copied === 'phone' ? <Check size={14} /> : <Copy size={14} />}
                    onClick={() => handleCopy('phone', profile.phone)}
                  >
                    {profile.phone}
                  </Button>
                </Stack>

                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Button
                    component="a"
                    href={profile.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="contained"
                    size="small"
                    startIcon={<Github size={15} />}
                  >
                    GitHub
                  </Button>
                  <Button
                    component="a"
                    href={profile.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="outlined"
                    size="small"
                    startIcon={<Linkedin size={15} />}
                  >
                    LinkedIn
                  </Button>
                  <Button
                    variant="outlined"
                    color="secondary"
                    size="small"
                    startIcon={<Printer size={15} />}
                    onClick={() => window.print()}
                  >
                    Print Summary
                  </Button>
                </Stack>

                <Box sx={{ pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="caption" className="mono" color="text.secondary">
                    IDEAL ROLES
                  </Typography>
                  <Stack direction="row" spacing={0.7} mt={1} flexWrap="wrap" useFlexGap>
                    {ROLE_TRACKS.map((r) => (
                      <Chip key={r} label={r} size="small" variant="outlined" />
                    ))}
                  </Stack>
                </Box>
              </Stack>
            </Paper>
          </Grid2>

          <Grid2 size={{ xs: 12, md: 7 }}>
            <Paper sx={{ p: 3 }}>
              <Box component="form" onSubmit={(e) => void handleSubmit(e)} noValidate>
                <Stack spacing={2}>
                  <Typography variant="h6">Send an Opportunity or Architecture Inquiry</Typography>

                  {error && <Alert severity="error">{error}</Alert>}
                  {receipt && <Alert severity="success">{receipt}</Alert>}

                  <Grid2 container spacing={2}>
                    <Grid2 size={{ xs: 12, sm: 6 }}>
                      <TextField
                        required
                        fullWidth
                        size="small"
                        label="Your Name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </Grid2>
                    <Grid2 size={{ xs: 12, sm: 6 }}>
                      <TextField
                        required
                        fullWidth
                        size="small"
                        type="email"
                        label="Work Email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </Grid2>
                  </Grid2>

                  <Grid2 container spacing={2}>
                    <Grid2 size={{ xs: 12, sm: 6 }}>
                      <TextField
                        fullWidth
                        size="small"
                        label="Company / Team"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                      />
                    </Grid2>
                    <Grid2 size={{ xs: 12, sm: 6 }}>
                      <TextField
                        select
                        fullWidth
                        size="small"
                        label="Role Track"
                        value={roleTrack}
                        onChange={(e) => setRoleTrack(e.target.value as (typeof ROLE_TRACKS)[number])}
                      >
                        {ROLE_TRACKS.map((track) => (
                          <MenuItem key={track} value={track}>
                            {track}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Grid2>
                  </Grid2>

                  <TextField
                    required
                    fullWidth
                    multiline
                    minRows={4}
                    label="Message"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share role scope, team focus, or interview timeline..."
                  />

                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={submitting}
                    startIcon={<Send size={16} />}
                    sx={{ alignSelf: 'flex-start' }}
                  >
                    {submitting ? 'Sending…' : 'Send Inquiry'}
                  </Button>
                </Stack>
              </Box>
            </Paper>
          </Grid2>
        </Grid2>
      </Stack>
    </Container>
  );
}
