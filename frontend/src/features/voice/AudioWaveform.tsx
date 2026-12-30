import { useEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '@/shared/motion/usePrefersReducedMotion';

interface AudioWaveformProps {
  active: boolean;
  mode: 'idle' | 'listening' | 'speaking';
}

const BARS = 42;
const HEIGHT = 76;
const COLOURS = { idle: '#475569', listening: '#10B981', speaking: '#818CF8' } as const;

/**
 * Bars that show whether the voice agent is idle, listening or speaking.
 *
 * They are a status animation, not a plot of the real audio signal, so the canvas is hidden
 * from screen readers; the same state is written as text next to it. The loop runs only while
 * listening or speaking, and not at all for a visitor who asked for less motion.
 */
export function AudioWaveform({ active, mode }: AudioWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const animate = active && !reducedMotion;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let width = 520;

    // Match the drawing surface to its size on screen and the pixel density, so the bars stay sharp.
    const fit = (): void => {
      width = canvas.clientWidth || 520;
      const density = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(HEIGHT * density);
      ctx.setTransform(density, 0, 0, density, 0, 0);
    };

    const draw = (time: number): void => {
      ctx.clearRect(0, 0, width, HEIGHT);
      ctx.fillStyle = COLOURS[mode];
      const slot = width / BARS;
      const barW = Math.min(8, Math.max(3, slot - 5));
      for (let i = 0; i < BARS; i += 1) {
        const level = animate
          ? Math.abs(Math.sin(time * 0.006 + i * 0.35)) * 0.72 + Math.abs(Math.cos(time * 0.004 - i * 0.2)) * 0.24
          : 0.14 + Math.abs(Math.sin(i * 0.45)) * 0.1;
        const barH = Math.max(6, level * (HEIGHT - 10));
        const x = i * slot + (slot - barW) / 2;
        const y = (HEIGHT - barH) / 2;
        if (typeof ctx.roundRect === 'function') {
          ctx.beginPath();
          ctx.roundRect(x, y, barW, barH, 3);
          ctx.fill();
        } else {
          ctx.fillRect(x, y, barW, barH);
        }
      }
      if (animate) {
        rafId = requestAnimationFrame(draw);
      }
    };

    fit();
    draw(performance.now());

    // A resize clears the canvas, so fit it again and, when no loop is running, redraw the still bars.
    const observer =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => {
            fit();
            if (!animate) draw(performance.now());
          })
        : null;
    observer?.observe(canvas);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [animate, mode]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-mode={mode}
      style={{ width: '100%', height: HEIGHT, display: 'block' }}
    />
  );
}
