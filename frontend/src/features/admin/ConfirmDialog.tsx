import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material';

export interface PendingConfirm {
  title: string;
  /** What will happen, in one or two plain sentences. */
  body: string;
  confirmLabel: string;
  run: () => void;
}

/**
 * Asks before something that cannot be undone. Cancel is the default button, so a stray
 * Enter or a second click never deletes anything.
 */
export function ConfirmDialog({ pending, onClose }: { pending: PendingConfirm | null; onClose: () => void }) {
  return (
    <Dialog
      open={pending !== null}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
    >
      <DialogTitle id="confirm-title">{pending?.title}</DialogTitle>
      <DialogContent>
        <DialogContentText id="confirm-body">{pending?.body}</DialogContentText>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button autoFocus onClick={onClose}>
          Cancel
        </Button>
        <Button
          color="error"
          variant="contained"
          onClick={() => {
            pending?.run();
            onClose();
          }}
        >
          {pending?.confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
