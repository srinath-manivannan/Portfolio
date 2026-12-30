import { useState, type FormEvent } from 'react';
import {
  Alert,
  AlertTitle,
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
import { DRAFT_REASON_TEXT, sendInquiry, type DraftReason } from './contactService';
import { buildInquiryEmailDraft, type InquiryEmailDraft } from './inquiryMailto';
import { INQUIRY_LIMITS, ROLE_TRACKS, inquirySchema, type RoleTrack } from './inquirySchema';

export default function ContactPage() {
  const profile = useAppSelector((s) => s.portfolio.profile);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [roleTrack, setRoleTrack] = useState<RoleTrack>('AI Full-Stack Engineer');
  const [message, setMessage] = useState('');
  // Hidden field that people never see. Bots fill it in and the server drops their message.
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [delivered, setDelivered] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ email: InquiryEmailDraft; reason: DraftReason } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const handleCopy = (label: string, val: string) => {
    void navigator.clipboard?.writeText(val);
    setCopied(label);
    window.setTimeout(() => setCopied(null), 1800);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setDelivered(null);
    setDraft(null);

    const parsed = inquirySchema.safeParse({
      name,
      email,
      company: company.trim() === '' ? undefined : company,
      roleTrack,
      message,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the form.');
      return;
    }

    setSubmitting(true);
    try {
      const outcome = await sendInquiry(parsed.data, website);
      if (outcome.kind === 'delivered') {
        setDelivered(outcome.message);
        setName('');
        setEmail('');
        setCompany('');
        setMessage('');
        return;
      }
      // The site could not deliver it. Hand over the message as an email the visitor sends
      // from their own mail app, and keep the form filled in (Rule 56).
      setDraft({
        email: buildInquiryEmailDraft(profile.email, parsed.data),
        reason: outcome.reason,
      });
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
          <Typography variant="h2" component="h1" sx={{ fontSize: { xs: '1.9rem', md: '2.6rem' }, mt: 0.5 }}>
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
                  <Typography variant="h6" component="h2">
                    Send a message
                  </Typography>

                  {error && <Alert severity="error">{error}</Alert>}
                  {delivered && <Alert severity="success">{delivered}</Alert>}
                  {draft && (
                    <Alert severity="info">
                      <AlertTitle>One more step: send it from your email</AlertTitle>
                      {DRAFT_REASON_TEXT[draft.reason]} Your message is written and ready. Open the
                      draft and press send, so it reaches {profile.email} and you keep a copy.
                      <Stack direction="row" spacing={1} mt={1.2} flexWrap="wrap" useFlexGap>
                        <Button
                          component="a"
                          href={draft.email.href}
                          variant="contained"
                          size="small"
                          startIcon={<Mail size={15} />}
                        >
                          Open email draft
                        </Button>
                        <Button
                          variant="outlined"
                          size="small"
                          startIcon={copied === 'message' ? <Check size={15} /> : <Copy size={15} />}
                          onClick={() => handleCopy('message', draft.email.text)}
                        >
                          {copied === 'message' ? 'Copied' : 'Copy message'}
                        </Button>
                      </Stack>
                      {!draft.email.bodyIncluded && (
                        <Typography variant="body2" mt={1}>
                          The message is too long to put into the draft. Press Copy message, then
                          paste it into the email.
                        </Typography>
                      )}
                    </Alert>
                  )}

                  <Box
                    aria-hidden="true"
                    sx={{ position: 'absolute', left: -9999, width: '1px', height: '1px', overflow: 'hidden' }}
                  >
                    <label>
                      Leave this field empty
                      <input
                        type="text"
                        name="website"
                        tabIndex={-1}
                        autoComplete="off"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                      />
                    </label>
                  </Box>

                  <Grid2 container spacing={2}>
                    <Grid2 size={{ xs: 12, sm: 6 }}>
                      <TextField
                        required
                        fullWidth
                        size="small"
                        label="Your Name"
                        name="name"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        slotProps={{ htmlInput: { maxLength: INQUIRY_LIMITS.name } }}
                      />
                    </Grid2>
                    <Grid2 size={{ xs: 12, sm: 6 }}>
                      <TextField
                        required
                        fullWidth
                        size="small"
                        type="email"
                        label="Work Email"
                        name="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        slotProps={{ htmlInput: { maxLength: INQUIRY_LIMITS.email } }}
                      />
                    </Grid2>
                  </Grid2>

                  <Grid2 container spacing={2}>
                    <Grid2 size={{ xs: 12, sm: 6 }}>
                      <TextField
                        fullWidth
                        size="small"
                        label="Company / Team"
                        name="company"
                        autoComplete="organization"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        slotProps={{ htmlInput: { maxLength: INQUIRY_LIMITS.company } }}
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
                    name="message"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share role scope, team focus, or interview timeline..."
                    slotProps={{ htmlInput: { maxLength: INQUIRY_LIMITS.message } }}
                    helperText={`${message.length} / ${INQUIRY_LIMITS.message}`}
                  />

                  <Typography variant="body2" color="text.secondary">
                    Your message goes to Srinath by email. This site keeps no copy of it.
                  </Typography>

                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={submitting}
                    startIcon={<Send size={16} />}
                    sx={{ alignSelf: 'flex-start' }}
                  >
                    {submitting ? 'Sending…' : 'Send message'}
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
