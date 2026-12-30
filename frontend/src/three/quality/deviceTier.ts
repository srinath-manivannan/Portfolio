/**
 * Chooses how much 3D a device should get, so the hero stays fast everywhere.
 * Pure function of a few browser hints, so it can be unit tested.
 */

export type DeviceTier = 'static' | 'lite' | 'full';

export interface DeviceHints {
  /** navigator.hardwareConcurrency, if known. */
  cores?: number;
  /** navigator.deviceMemory in GB, if known. */
  memoryGb?: number;
  /** Narrow touch screen. */
  mobile: boolean;
  /** The visitor asked the system for less motion. */
  reducedMotion: boolean;
  /** The visitor asked the browser to save data. */
  saveData: boolean;
  /** WebGL is available at all. */
  webgl: boolean;
}

export interface TierSettings {
  tier: DeviceTier;
  /** Start the 3D scene without being asked. */
  autoStart: boolean;
  maxDpr: number;
  shadows: boolean;
  envResolution: number;
}

export const TIER_SETTINGS: Record<DeviceTier, TierSettings> = {
  static: { tier: 'static', autoStart: false, maxDpr: 1, shadows: false, envResolution: 64 },
  lite: { tier: 'lite', autoStart: true, maxDpr: 1.25, shadows: false, envResolution: 128 },
  full: { tier: 'full', autoStart: true, maxDpr: 1.75, shadows: true, envResolution: 256 },
};

export function pickDeviceTier(hints: DeviceHints): TierSettings {
  if (!hints.webgl || hints.reducedMotion || hints.saveData) {
    return TIER_SETTINGS.static;
  }
  const cores = hints.cores ?? 4;
  const memory = hints.memoryGb ?? 4;
  if (cores <= 2 || memory <= 2) {
    return TIER_SETTINGS.static;
  }
  if (hints.mobile || cores <= 4 || memory <= 4) {
    return TIER_SETTINGS.lite;
  }
  return TIER_SETTINGS.full;
}
