import { useEffect, useRef, useState } from 'react';
import { formatCount, splitCountValue } from '@/shared/motion/countUp';
import { usePrefersReducedMotion } from '@/shared/motion/usePrefersReducedMotion';

interface CountUpProps {
  value: string;
  durationMs?: number;
}

/**
 * Counts a figure up to its value the first time it is seen. Screen readers and
 * reduced-motion visitors get the final value straight away.
 */
export function CountUp({ value, durationMs = 1100 }: CountUpProps) {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const [text, setText] = useState(value);

  useEffect(() => {
    const node = ref.current;
    const parts = splitCountValue(value);
    if (!node || !parts || reduced || typeof IntersectionObserver !== 'function') {
      setText(value);
      return undefined;
    }
    let frame = 0;
    let started = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (started || !entries.some((entry) => entry.isIntersecting)) return;
        started = true;
        observer.disconnect();
        const t0 = performance.now();
        const tick = (now: number) => {
          const progress = (now - t0) / durationMs;
          setText(formatCount(parts, progress));
          if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [durationMs, reduced, value]);

  return (
    <span ref={ref}>
      <span aria-hidden="true">{text}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
}
