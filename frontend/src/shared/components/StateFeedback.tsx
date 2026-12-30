import { Alert, Box, Button, Skeleton, Stack, Typography } from '@mui/material';
import { RefreshCw } from 'lucide-react';

export function LoadingPanel({ rows = 3 }: { rows?: number }) {
  return (
    <Stack spacing={1.5} aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} variant="rounded" height={i === 0 ? 52 : 76} />
      ))}
    </Stack>
  );
}

export function ErrorPanel({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <Alert
      severity="error"
      action={
        onRetry ? (
          <Button color="inherit" size="small" startIcon={<RefreshCw size={14} />} onClick={onRetry}>
            Retry
          </Button>
        ) : undefined
      }
    >
      {message}
    </Alert>
  );
}

export function EmptyPanel({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <Box
      sx={{
        p: 4,
        textAlign: 'center',
        border: '1px dashed',
        borderColor: 'divider',
        borderRadius: 3,
      }}
    >
      <Typography variant="subtitle1" component="p" fontWeight={600}>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" mt={0.5}>
        {subtitle}
      </Typography>
    </Box>
  );
}
