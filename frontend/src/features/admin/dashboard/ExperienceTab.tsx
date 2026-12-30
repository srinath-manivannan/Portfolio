import { useState } from 'react';
import { Box, Button, FormControlLabel, Grid2, Paper, Stack, Switch, TextField, Typography } from '@mui/material';
import { Plus, Save, Trash2 } from 'lucide-react';
import { removeExperience, saveExperience } from '@/features/admin/adminService';
import type { ExperienceUpsertPayload } from '@/features/admin/admin.types';
import { splitCommas, splitLines, type OwnerActions } from '@/features/admin/dashboard/ownerActions';
import { toSlug } from '@/features/admin/slug';
import type { ExperienceItem } from '@/shared/types/portfolio.types';

const EMPTY_EXPERIENCE: ExperienceUpsertPayload = {
  id: '',
  role: '',
  company: '',
  location: 'Chennai, India',
  period: '2026 – Present',
  current: false,
  summary: '',
  bullets: [],
  stack: [],
};

interface Draft {
  form: ExperienceUpsertPayload;
  /** The bullet points as typed: one per line. */
  bulletsText: string;
  /** The tech stack as typed: comma separated. */
  stackText: string;
  isNew: boolean;
}

const NEW_DRAFT: Draft = { form: EMPTY_EXPERIENCE, bulletsText: '', stackText: '', isNew: true };

function draftOf(experience: ExperienceItem): Draft {
  return {
    form: { ...experience },
    bulletsText: experience.bullets.join('\n'),
    stackText: experience.stack.join(', '),
    isNew: false,
  };
}

/** Lists the jobs and edits one at a time. */
export function ExperienceTab({ experiences, actions }: { experiences: ExperienceItem[]; actions: OwnerActions }) {
  const [draft, setDraft] = useState<Draft>(NEW_DRAFT);
  const { form, isNew } = draft;

  const set = (field: 'id' | 'role' | 'company' | 'period' | 'location' | 'summary') =>
    (event: { target: { value: string } }) =>
      setDraft((current) => ({ ...current, form: { ...current.form, [field]: event.target.value } }));

  const save = async (): Promise<void> => {
    const payload: ExperienceUpsertPayload = {
      ...form,
      id: toSlug(form.id),
      bullets: splitLines(draft.bulletsText),
      stack: splitCommas(draft.stackText),
    };
    const saved = await actions.run(() => saveExperience(payload, isNew), `Experience "${payload.role}" saved live.`);
    if (saved) setDraft(NEW_DRAFT);
  };

  return (
    <Grid2 container spacing={3}>
      <Grid2 size={{ xs: 12, lg: 6 }}>
        <Stack spacing={1.5}>
          {experiences.map((experience) => (
            <Paper key={experience.id} sx={{ p: 2 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                <Box>
                  <Typography variant="subtitle1" component="h3" fontWeight={700}>{experience.role}</Typography>
                  <Typography variant="caption" color="text.secondary">{experience.company} · {experience.period}</Typography>
                </Box>
                <Stack direction="row" spacing={0.5}>
                  <Button size="small" aria-label={`Edit experience ${experience.role}`} onClick={() => setDraft(draftOf(experience))}>
                    Edit
                  </Button>
                  <Button
                    size="small"
                    color="error"
                    aria-label={`Delete experience ${experience.role}`}
                    onClick={() =>
                      actions.confirm({
                        title: `Delete "${experience.role}"?`,
                        body: 'This job entry is removed from the site at once. This cannot be undone.',
                        confirmLabel: 'Delete experience',
                        run: () => void actions.run(() => removeExperience(experience.id), `Deleted "${experience.role}".`),
                      })
                    }
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </Button>
                </Stack>
              </Stack>
            </Paper>
          ))}
        </Stack>
      </Grid2>
      <Grid2 size={{ xs: 12, lg: 6 }}>
        <Paper sx={{ p: 3 }}>
          <Stack spacing={1.8}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="h6" component="h2">{isNew ? 'Add Experience' : `Edit: ${form.id}`}</Typography>
              {!isNew && (
                <Button size="small" startIcon={<Plus size={14} />} onClick={() => setDraft(NEW_DRAFT)}>
                  New
                </Button>
              )}
            </Stack>
            <TextField label="ID (e.g. acme-ai)" size="small" disabled={!isNew} value={form.id} onChange={set('id')} />
            <TextField label="Role Title" size="small" value={form.role} onChange={set('role')} />
            <Grid2 container spacing={1.5}>
              <Grid2 size={6}><TextField label="Company" fullWidth size="small" value={form.company} onChange={set('company')} /></Grid2>
              <Grid2 size={6}><TextField label="Period" fullWidth size="small" value={form.period} onChange={set('period')} /></Grid2>
            </Grid2>
            <Grid2 container spacing={1.5} alignItems="center">
              <Grid2 size={{ xs: 12, sm: 7 }}>
                <TextField label="Location" fullWidth size="small" value={form.location} onChange={set('location')} />
              </Grid2>
              <Grid2 size={{ xs: 12, sm: 5 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={form.current}
                      onChange={(_, checked) => setDraft((current) => ({ ...current, form: { ...current.form, current: checked } }))}
                    />
                  }
                  label="Current Role"
                />
              </Grid2>
            </Grid2>
            <TextField label="Summary" size="small" value={form.summary} onChange={set('summary')} />
            <TextField
              label="Bullets (one per line)"
              multiline
              minRows={3}
              size="small"
              value={draft.bulletsText}
              onChange={(event) => setDraft((current) => ({ ...current, bulletsText: event.target.value }))}
            />
            <TextField
              label="Stack (comma separated)"
              size="small"
              value={draft.stackText}
              onChange={(event) => setDraft((current) => ({ ...current, stackText: event.target.value }))}
            />
            <Button variant="contained" startIcon={<Save size={16} />} onClick={() => void save()}>
              {isNew ? 'Create Role' : 'Update Role'}
            </Button>
          </Stack>
        </Paper>
      </Grid2>
    </Grid2>
  );
}
