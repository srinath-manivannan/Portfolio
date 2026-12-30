import { useEffect, useState } from 'react';
import { useIsClient } from '@/shared/browser/useIsClient';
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
  /**
   * False in the HTML made at build time and in the first pass over it, when nothing about
   * the device is known yet; true once the real device has been read.
   */
  known: boolean;
  /** WebGL exists, so the visitor can be offered 3D even on the picture-only tier. */
  canStart3d: boolean;
  /** Mouse or trackpad: safe to let a drag rotate the scene without blocking page scroll. */
  finePointer: boolean;
}

/** What the HTML made at build time assumes: a still picture, no 3D offered yet. */
const PRERENDER_STATE: DeviceTierState = { settings: TIER_SETTINGS.static, known: false, canStart3d: false, finePointer: false };

/** Device tier for 3D scenes; re-evaluated if the visitor changes the reduced-motion setting. */
export function useDeviceTier(): DeviceTierState {
  const isClient = useIsClient();
  const [state, setState] = useState<DeviceTierState>(() => ({
    settings: readTier(),
    known: true,
    canStart3d: typeof window !== 'undefined' && supportsWebGL(),
    finePointer:
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: fine)').matches
        : false,
  }));

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () =>
      setState({
        settings: readTier(),
        known: true,
        canStart3d: supportsWebGL(),
        finePointer: window.matchMedia('(pointer: fine)').matches,
      });
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  // The first pass over prerendered HTML must match it; the real device tier follows at once.
  return isClient ? state : PRERENDER_STATE;
}
