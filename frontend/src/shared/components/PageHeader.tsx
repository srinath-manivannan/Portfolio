import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';

interface PageHeaderProps {
  /** Short label above the title, written in capitals. */
  eyebrow: string;
  /** The page's one main heading. */
  title: string;
  /** One or two sentences that say what the page is for. */
  children: ReactNode;
}

/**
 * The title block at the top of every inner page. One component, so every page has the same
 * heading size, the same spacing and exactly one main heading.
 */
export function PageHeader({ eyebrow, title, children }: PageHeaderProps) {
  return (
    <Box>
      <Typography variant="caption" component="p" className="mono" color="primary.main">
        {eyebrow}
      </Typography>
      <Typography variant="h2" component="h1" sx={{ fontSize: { xs: '1.9rem', md: '2.6rem' }, mt: 0.5 }}>
        {title}
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 760, mt: 0.8 }}>
        {children}
      </Typography>
    </Box>
  );
}
