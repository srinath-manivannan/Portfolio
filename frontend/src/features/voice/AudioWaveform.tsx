import { useEffect, useRef } from 'react';

interface AudioWaveformProps {
  active: boolean;
  mode: 'idle' | 'listening' | 'speaking';
}

/** Lightweight 60fps canvas waveform respecting Rule 70 (pauses animation loop when idle). */
export function AudioWaveform({ active, mode }: AudioWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const bars = 42;
    let rafId = 0;

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      const color = mode === 'listening' ? '#10B981' : mode === 'speaking' ? '#818CF8' : '#475569';
      ctx.fillStyle = color;

      const barGap = width / bars;
      for (let i = 0; i < bars; i += 1) {
        const wave = active
          ? Math.abs(Math.sin(time * 0.006 + i * 0.35)) * 0.72 +
            Math.abs(Math.cos(time * 0.004 - i * 0.2)) * 0.24
          : 0.14 + Math.abs(Math.sin(i * 0.45)) * 0.1;
        const barH = Math.max(6, wave * (height - 10));
        const x = i * barGap + 2;
        const y = (height - barH) / 2;
        const barW = Math.max(3, barGap - 5);
        if (typeof ctx.roundRect === 'function') {
          ctx.beginPath();
          ctx.roundRect(x, y, barW, barH, 3);
          ctx.fill();
        } else {
          ctx.fillRect(x, y, barW, barH);
        }
      }

      if (active) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw(performance.now());
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [active, mode]);

  return (
    <canvas
      ref={canvasRef}
      width={520}
      height={76}
      aria-label="Live voice audio waveform"
      style={{ width: '100%', height: 76, display: 'block' }}
    />
  );
}
