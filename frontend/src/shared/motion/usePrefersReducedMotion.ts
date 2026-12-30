import { useEffect, useState } from 'react';
import { useIsClient } from '@/shared/browser/useIsClient';

const QUERY = '(prefers-reduced-motion: reduce)';

function read(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(QUERY).matches
    : false;
}

/** True when the visitor asked their system for less motion. */
export function usePrefersReducedMotion(): boolean {
  const isClient = useIsClient();
  const [reduced, setReduced] = useState(read);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia(QUERY);
    const onChange = () => setReduced(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  // The HTML made at build time is drawn for "no preference"; the first pass over it must match.
  return isClient ? reduced : false;
}
