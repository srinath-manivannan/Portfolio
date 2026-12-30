import { describe, expect, it } from 'vitest';
import { pickDeviceTier, type DeviceHints } from '@/three/quality/deviceTier';

const base: DeviceHints = { cores: 8, memoryGb: 8, mobile: false, reducedMotion: false, saveData: false, webgl: true };

describe('pickDeviceTier', () => {
  it('gives a capable desktop the full scene', () => {
    expect(pickDeviceTier(base).tier).toBe('full');
  });

  it('gives phones and mid machines the lite scene', () => {
    expect(pickDeviceTier({ ...base, mobile: true }).tier).toBe('lite');
    expect(pickDeviceTier({ ...base, cores: 4 }).tier).toBe('lite');
    expect(pickDeviceTier({ ...base, memoryGb: 4 }).tier).toBe('lite');
  });

  it('shows a picture only when the visitor asked for less motion or data, or WebGL is missing', () => {
    expect(pickDeviceTier({ ...base, reducedMotion: true })).toMatchObject({ tier: 'static', autoStart: false });
    expect(pickDeviceTier({ ...base, saveData: true }).tier).toBe('static');
    expect(pickDeviceTier({ ...base, webgl: false }).tier).toBe('static');
  });

  it('shows a picture only on very weak devices', () => {
    expect(pickDeviceTier({ ...base, cores: 2 }).tier).toBe('static');
    expect(pickDeviceTier({ ...base, memoryGb: 1 }).tier).toBe('static');
  });

  it('assumes a mid device when the browser hides its hardware', () => {
    expect(pickDeviceTier({ mobile: false, reducedMotion: false, saveData: false, webgl: true }).tier).toBe('lite');
  });

  it('never raises pixel density above the tier cap', () => {
    expect(pickDeviceTier(base).maxDpr).toBeLessThanOrEqual(1.75);
    expect(pickDeviceTier({ ...base, mobile: true }).maxDpr).toBeLessThanOrEqual(1.25);
  });
});
