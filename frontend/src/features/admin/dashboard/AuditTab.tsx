import { Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import { Download, RotateCcw } from 'lucide-react';
import type { AuditEntry } from '@/features/admin/admin.types';
import { resetStoreDefaults } from '@/features/admin/adminService';
import type { OwnerActions } from '@/features/admin/dashboard/ownerActions';

interface Props {
  auditLog: AuditEntry[];
  actions: OwnerActions;
  onDownloadBackup: () => void;
}

/** Backup, reset, and the list of changes the owner has made. */
export function AuditTab({ auditLog, actions, onDownloadBackup }: Props) {
  return (
    <Paper sx={{ p: 3 }}>
      <Stack spacing={2.5}>
        <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
          <Button variant="outlined" startIcon={<Download size={15} />} onClick={onDownloadBackup}>
            Download JSON Backup
          </Button>
          <Button
            variant="outlined"
            color="warning"
            startIcon={<RotateCcw size={15} />}
            onClick={() =>
              actions.confirm({
                title: 'Reset everything to the resume defaults?',
                body: 'Every edit made here (profile, projects and experience) is replaced by the built-in resume data. Download a backup first if you may want the edits back.',
                confirmLabel: 'Reset everything',
                run: () => void actions.run(resetStoreDefaults, 'Restored seeded resume defaults.'),
              })
            }
          >
            Reset to Resume Defaults
          </Button>
        </Stack>
        <Stack spacing={1}>
          {auditLog.length === 0 ? (
            <Typography variant="body2" color="text.secondary">No audit entries yet.</Typography>
          ) : (
            auditLog.map((entry) => (
              <Box key={entry.id} sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Chip size="small" color="primary" label={entry.action} className="mono" />
                  <Typography variant="caption" className="mono">{entry.target}</Typography>
                  <Typography variant="caption" color="text.secondary">{entry.timestamp}</Typography>
                </Stack>
                {entry.detail && <Typography variant="caption" color="text.secondary">{entry.detail}</Typography>}
              </Box>
            ))
          )}
        </Stack>
      </Stack>
    </Paper>
  );
}
