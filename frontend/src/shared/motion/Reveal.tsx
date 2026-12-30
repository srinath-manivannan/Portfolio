import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Box, type SxProps, type Theme } from '@mui/material';
import { useIsClient } from '@/shared/browser/useIsClient';

interface RevealProps {
  children: ReactNode;
  /** Delay in milliseconds, for staggering neighbours. */
  delay?: number;
  sx?: SxProps<Theme>;
}

/**
 * Fades and lifts its content into place the first time it scrolls into view.
 * Content stays fully visible when the browser has no IntersectionObserver, and
 * the CSS turns the effect off for visitors who prefer reduced motion.
 */
export function Reveal({ children, delay = 0, sx }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isClient = useIsClient();
  // Content that came with the page's HTML is already on screen, so it simply stays shown:
  // hiding it again to play the entrance would make the page flicker.
  const [shown, setShown] = useState(() => !isClient || typeof IntersectionObserver !== 'function');

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver !== 'function') {
      setShown(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -6% 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <Box
      ref={ref}
      className="reveal"
      data-revealed={shown ? 'true' : 'false'}
      style={{ transitionDelay: shown ? `${delay}ms` : '0ms' }}
      sx={{ height: '100%', ...sx }}
    >
      {children}
    </Box>
  );
}
