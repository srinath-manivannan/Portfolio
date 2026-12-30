import { useState } from 'react';
import { Box, Button, Grid2, Paper, Stack, TextField, Typography } from '@mui/material';
import { Plus, Save, Trash2 } from 'lucide-react';
import { removeProject, saveProject } from '@/features/admin/adminService';
import type { ProjectUpsertPayload } from '@/features/admin/admin.types';
import { splitCommas, splitLines, type OwnerActions } from '@/features/admin/dashboard/ownerActions';
import { toSlug } from '@/features/admin/slug';
import type { ProjectItem } from '@/shared/types/portfolio.types';

const EMPTY_PROJECT: ProjectUpsertPayload = {
  id: '',
  title: '',
  org: '',
  period: '2026',
  category: 'AI Systems',
  tagline: '',
  impact: [],
  stack: [],
  liveUrl: null,
  githubUrl: null,
  labRoute: '/systems',
};

interface Draft {
  form: ProjectUpsertPayload;
  /** The impact points as typed: one per line. */
  impactText: string;
  /** The tech stack as typed: comma separated. */
  stackText: string;
  isNew: boolean;
}

const NEW_DRAFT: Draft = { form: EMPTY_PROJECT, impactText: '', stackText: '', isNew: true };

function draftOf(project: ProjectItem): Draft {
  return {
    form: {
      id: project.id,
      title: project.title,
      org: project.org,
      period: project.period,
      category: project.category,
      tagline: project.tagline,
      impact: project.impact,
      stack: project.stack,
      liveUrl: project.liveUrl,
      githubUrl: project.githubUrl,
      labRoute: project.labRoute,
    },
    impactText: project.impact.join('\n'),
    stackText: project.stack.join(', '),
    isNew: false,
  };
}

/** Lists the projects and edits one at a time. */
export function ProjectsTab({ projects, actions }: { projects: ProjectItem[]; actions: OwnerActions }) {
  const [draft, setDraft] = useState<Draft>(NEW_DRAFT);
  const { form, isNew } = draft;

  const set = (field: 'id' | 'title' | 'org' | 'category' | 'tagline' | 'liveUrl' | 'githubUrl') =>
    (event: { target: { value: string } }) =>
      setDraft((current) => ({ ...current, form: { ...current.form, [field]: event.target.value } }));

  const save = async (): Promise<void> => {
    const payload: ProjectUpsertPayload = {
      ...form,
      id: toSlug(form.id),
      impact: splitLines(draft.impactText),
      stack: splitCommas(draft.stackText),
      liveUrl: form.liveUrl?.trim() || null,
      githubUrl: form.githubUrl?.trim() || null,
    };
    const saved = await actions.run(() => saveProject(payload, isNew), `Project "${payload.title}" saved live.`);
    if (saved) setDraft(NEW_DRAFT);
  };

  return (
    <Grid2 container spacing={3}>
      <Grid2 size={{ xs: 12, lg: 6 }}>
        <Stack spacing={1.5}>
          {projects.map((project) => (
            <Paper key={project.id} sx={{ p: 2 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                <Box>
                  <Typography variant="subtitle1" component="h3" fontWeight={700}>{project.title}</Typography>
                  <Typography variant="caption" color="text.secondary">{project.org} · {project.category}</Typography>
                </Box>
                <Stack direction="row" spacing={0.5}>
                  <Button size="small" aria-label={`Edit project ${project.title}`} onClick={() => setDraft(draftOf(project))}>
                    Edit
                  </Button>
                  <Button
                    size="small"
                    color="error"
                    aria-label={`Delete project ${project.title}`}
                    onClick={() =>
                      actions.confirm({
                        title: `Delete "${project.title}"?`,
                        body: 'The project is removed from the site at once. This cannot be undone.',
                        confirmLabel: 'Delete project',
                        run: () => void actions.run(() => removeProject(project.id), `Deleted "${project.title}".`),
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
              <Typography variant="h6" component="h2">{isNew ? 'Add New Project' : `Edit: ${form.id}`}</Typography>
              {!isNew && (
                <Button size="small" startIcon={<Plus size={14} />} onClick={() => setDraft(NEW_DRAFT)}>
                  New
                </Button>
              )}
            </Stack>
            <TextField label="Slug ID (e.g. voice-v2)" size="small" disabled={!isNew} value={form.id} onChange={set('id')} />
            <TextField label="Title" size="small" value={form.title} onChange={set('title')} />
            <Grid2 container spacing={1.5}>
              <Grid2 size={6}><TextField label="Org" fullWidth size="small" value={form.org} onChange={set('org')} /></Grid2>
              <Grid2 size={6}><TextField label="Category" fullWidth size="small" value={form.category} onChange={set('category')} /></Grid2>
            </Grid2>
            <TextField label="Tagline" size="small" value={form.tagline} onChange={set('tagline')} />
            <TextField
              label="Impact Bullets (one per line)"
              multiline
              minRows={3}
              size="small"
              value={draft.impactText}
              onChange={(event) => setDraft((current) => ({ ...current, impactText: event.target.value }))}
            />
            <TextField
              label="Tech Stack (comma separated)"
              size="small"
              value={draft.stackText}
              onChange={(event) => setDraft((current) => ({ ...current, stackText: event.target.value }))}
            />
            <Grid2 container spacing={1.5}>
              <Grid2 size={6}><TextField label="Live URL" fullWidth size="small" value={form.liveUrl ?? ''} onChange={set('liveUrl')} /></Grid2>
              <Grid2 size={6}><TextField label="GitHub URL" fullWidth size="small" value={form.githubUrl ?? ''} onChange={set('githubUrl')} /></Grid2>
            </Grid2>
            <Button variant="contained" startIcon={<Save size={16} />} onClick={() => void save()}>
              {isNew ? 'Create Project' : 'Update Project'}
            </Button>
          </Stack>
        </Paper>
      </Grid2>
    </Grid2>
  );
}
