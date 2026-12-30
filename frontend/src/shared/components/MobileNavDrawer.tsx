import { Link as RouterLink } from 'react-router';
import { Box, Button, Chip, Drawer, IconButton, Stack, Typography } from '@mui/material';
import { X } from 'lucide-react';
import { isNavItemActive, NAV_ITEMS } from '@/shared/components/navItems';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Address of the page on screen, to mark its link. */
  pathname: string;
  statusLabel: string;
  statusDetail: string;
}

/**
 * The navigation menu on phones and tablets. It is loaded the first time it is opened (and
 * warmed up shortly after the first screen is shown), so its code is not part of the first load.
 */
export default function MobileNavDrawer({ open, onClose, pathname, statusLabel, statusDetail }: Props) {
  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{ role: 'dialog', 'aria-modal': true, 'aria-label': 'Navigation menu' }}
    >
      <Box sx={{ width: 280, p: 2.5 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="subtitle1" component="p" fontWeight={700}>
            Navigation
          </Typography>
          <IconButton onClick={onClose} aria-label="Close navigation menu">
            <X size={18} />
          </IconButton>
        </Stack>
        <Stack component="nav" aria-label="Primary navigation" spacing={0.75}>
          {NAV_ITEMS.map((item) => {
            const active = isNavItemActive(item.to, pathname);
            return (
              <Button
                key={item.to}
                component={RouterLink}
                to={item.to}
                onClick={onClose}
                aria-current={active ? 'page' : undefined}
                variant={active ? 'contained' : 'text'}
                sx={{ justifyContent: 'flex-start', minHeight: 44 }}
              >
                {item.label}
              </Button>
            );
          })}
        </Stack>
        <Chip
          size="small"
          variant="outlined"
          label={statusLabel}
          title={statusDetail}
          sx={{ mt: 3, fontFamily: 'var(--font-mono)' }}
        />
      </Box>
    </Drawer>
  );
}
