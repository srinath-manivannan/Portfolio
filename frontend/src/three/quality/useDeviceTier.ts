import { useEffect, useState } from 'react';
import { pickDeviceTier, TIER_SETTINGS, type TierSettings } from '@/three/quality/deviceTier';

interface NavigatorHints {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function readTier(): TierSettings {
  if (typeof window === 'undefined') return TIER_SETTINGS.static;
  const nav = navigator as Navigator & NavigatorHints;
  const query = (q: string) => (typeof window.matchMedia === 'function' ? window.matchMedia(q).matches : false);
  return pickDeviceTier({
    cores: nav.hardwareConcurrency,
    memoryGb: nav.deviceMemory,
    mobile: query('(pointer: coarse)') || window.innerWidth < 720,
    reducedMotion: query('(prefers-reduced-motion: reduce)'),
    saveData: nav.connection?.saveData === true,
    webgl: supportsWebGL(),
  });
}

export interface DeviceTierState {
  settings: TierSettings;
  /** Mouse or trackpad: safe to let a drag rotate the scene without blocking page scroll. */
  finePointer: boolean;
}

/** Device tier for 3D scenes; re-evaluated if the visitor changes the reduced-motion setting. */
export function useDeviceTier(): DeviceTierState {
  const [state, setState] = useState<DeviceTierState>(() => ({
    settings: readTier(),
    finePointer:
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: fine)').matches
        : false,
  }));

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () =>
      setState({ settings: readTier(), finePointer: window.matchMedia('(pointer: fine)').matches });
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return state;
}
