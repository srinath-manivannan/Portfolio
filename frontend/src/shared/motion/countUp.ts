/** Splits a display value such as "~420 ms" or "97.5%" into the part that can count up. */
export interface CountParts {
  prefix: string;
  target: number;
  decimals: number;
  suffix: string;
}

const NUMBER = /(\d[\d,]*(?:\.\d+)?)/;

export function splitCountValue(value: string): CountParts | null {
  const match = NUMBER.exec(value);
  if (!match) return null;
  const raw = match[1];
  const target = Number(raw.replace(/,/g, ''));
  if (!Number.isFinite(target)) return null;
  const dot = raw.indexOf('.');
  return {
    prefix: value.slice(0, match.index),
    target,
    decimals: dot === -1 ? 0 : raw.length - dot - 1,
    suffix: value.slice(match.index + raw.length),
  };
}

/** Text to show at `progress` (0..1) of the count. */
export function formatCount(parts: CountParts, progress: number): string {
  const p = Math.min(1, Math.max(0, progress));
  const eased = 1 - Math.pow(1 - p, 3);
  const current = parts.target * eased;
  const shown = p >= 1 ? parts.target : current;
  const text = shown.toLocaleString('en-US', {
    minimumFractionDigits: parts.decimals,
    maximumFractionDigits: parts.decimals,
  });
  return `${parts.prefix}${text}${parts.suffix}`;
}
