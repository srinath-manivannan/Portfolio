import { QRCodeSVG } from 'qrcode.react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import { Printer } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  payload: string;
}

export function QrLabelModal({ open, onClose, title, subtitle, payload }: Props) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="qr-label-title">
      <DialogTitle id="qr-label-title">Printable QR Bin Label</DialogTitle>
      <DialogContent>
        <Box
          sx={{
            p: 3,
            bgcolor: '#FFFFFF',
            color: '#0B1120',
            borderRadius: 2.5,
            border: '2px dashed #CBD5E1',
            textAlign: 'center',
          }}
        >
          <Stack spacing={1.5} alignItems="center">
            <Typography variant="h6" component="p" fontWeight={700}>
              {title}
            </Typography>
            <Typography variant="caption" color="#475569">
              {subtitle}
            </Typography>
            {/* The code carries the text printed under it, so that text is its name. */}
            <QRCodeSVG value={payload} size={172} level="M" marginSize={4} title={`QR code for ${title}`} />
            <Typography
              variant="caption"
              className="mono"
              sx={{ wordBreak: 'break-all', color: '#334155', fontSize: '0.68rem' }}
            >
              {payload}
            </Typography>
          </Stack>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" startIcon={<Printer size={15} />} onClick={() => window.print()}>
          Print Label
        </Button>
      </DialogActions>
    </Dialog>
  );
}
