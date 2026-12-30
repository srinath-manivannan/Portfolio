import { useEffect, useState } from 'react';
import { Button, Grid2, Paper, Stack, TextField } from '@mui/material';
import { Save } from 'lucide-react';
import { saveProfile } from '@/features/admin/adminService';
import type { OwnerActions } from '@/features/admin/dashboard/ownerActions';
import type { ProfileBundle } from '@/shared/types/portfolio.types';

type ProfileText = Pick<ProfileBundle, 'headline' | 'tagline' | 'location' | 'availability' | 'summary'>;

const pick = (profile: ProfileBundle): ProfileText => ({
  headline: profile.headline,
  tagline: profile.tagline,
  location: profile.location,
  availability: profile.availability,
  summary: profile.summary,
});

/** Edits the short texts about the owner that appear across the site. */
export function ProfileTab({ profile, actions }: { profile: ProfileBundle; actions: OwnerActions }) {
  const [form, setForm] = useState<ProfileText>(() => pick(profile));

  // After a save the page reloads the site data; show what the server now has.
  useEffect(() => {
    setForm(pick(profile));
  }, [profile]);

  const set = (field: keyof ProfileText) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  return (
    <Paper sx={{ p: 3 }}>
      <Stack spacing={2.2} maxWidth={760}>
        <TextField label="Headline" size="small" value={form.headline} onChange={set('headline')} />
        <TextField label="Tagline" size="small" value={form.tagline} onChange={set('tagline')} />
        <Grid2 container spacing={2}>
          <Grid2 size={{ xs: 12, sm: 6 }}>
            <TextField label="Location" fullWidth size="small" value={form.location} onChange={set('location')} />
          </Grid2>
          <Grid2 size={{ xs: 12, sm: 6 }}>
            <TextField label="Availability" fullWidth size="small" value={form.availability} onChange={set('availability')} />
          </Grid2>
        </Grid2>
        <TextField label="Summary" multiline minRows={4} value={form.summary} onChange={set('summary')} />
        <Button
          variant="contained"
          startIcon={<Save size={16} />}
          onClick={() => void actions.run(() => saveProfile(form), 'Profile updated live.')}
          sx={{ alignSelf: 'flex-start' }}
        >
          Save Profile Live
        </Button>
      </Stack>
    </Paper>
  );
}
