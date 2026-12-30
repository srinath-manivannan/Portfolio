import { describe, expect, it } from 'vitest';
import {
  createGesturePose,
  sampleGesture,
  TYPE_HEAD_DOWN,
  TYPE_HEAD_UP,
  TYPE_LOOK_CYCLE_S,
  typeLookUp,
  type GestureId,
} from '@/three/avatar/gestures';

const ALL: GestureId[] = ['idle', 'wave', 'present', 'type'];

describe('sampleGesture', () => {
  it('always returns unit directions', () => {
    const pose = createGesturePose();
    ALL.forEach((g) => {
      [0, 0.37, 1.9, 12.4].forEach((t) => {
        sampleGesture(g, t, 0.5, pose);
        (['left', 'right'] as const).forEach((side) => {
          if (pose.weight[side] > 0) {
            expect(pose.arm[side].upper.length()).toBeCloseTo(1, 6);
            expect(pose.arm[side].fore.length()).toBeCloseTo(1, 6);
          }
        });
      });
    });
  });

  it('leaves both arms to the idle animation when idle', () => {
    const pose = sampleGesture('idle', 3, 0, createGesturePose());
    expect(pose.weight).toEqual({ left: 0, right: 0 });
  });

  it('waves with the right arm only, forearm above the elbow', () => {
    const pose = sampleGesture('wave', 0.5, 0, createGesturePose());
    expect(pose.weight.right).toBe(1);
    expect(pose.weight.left).toBe(0);
    expect(pose.arm.right.fore.y).toBeGreaterThan(0.8);
    expect(pose.arm.right.upper.x).toBeLessThan(0);
  });

  it('mirrors the typing pose across the body', () => {
    const pose = sampleGesture('type', 0, 0, createGesturePose());
    expect(pose.arm.left.upper.x).toBeCloseTo(-pose.arm.right.upper.x, 6);
    expect(pose.arm.left.upper.y).toBeCloseTo(pose.arm.right.upper.y, 6);
    expect(pose.arm.left.twist).toBeCloseTo(-(pose.arm.right.twist ?? 0), 6);
  });

  it('types with the elbows at the sides and both forearms turned in toward the keyboard', () => {
    // Sampled over several seconds: the hands move a little but always stay turned inward.
    for (const t of [0, 0.4, 1.3, 2.9, 5.5, 8.1]) {
      const pose = sampleGesture('type', t, 0, createGesturePose());
      expect(pose.weight).toEqual({ left: 1, right: 1 });
      // Upper arms hang almost straight down.
      expect(pose.arm.right.upper.y).toBeLessThan(-0.9);
      expect(pose.arm.left.upper.y).toBeLessThan(-0.9);
      // The right arm is on -X: its forearm points forward (+Z) and inward (+X). The left mirrors it.
      expect(pose.arm.right.fore.z).toBeGreaterThan(0.7);
      expect(pose.arm.right.fore.x).toBeGreaterThan(0.4);
      expect(pose.arm.left.fore.z).toBeGreaterThan(0.7);
      expect(pose.arm.left.fore.x).toBeLessThan(-0.4);
      // Roughly level: a hand hovering over keys, not pressed into the desk or lifted off it.
      expect(Math.abs(pose.arm.right.fore.y)).toBeLessThan(0.2);
    }
  });

  it('the two hands tap out of step, like fingers on keys', () => {
    const differences = [0.1, 0.25, 0.4, 0.55].map((t) => {
      const pose = sampleGesture('type', t, 0, createGesturePose());
      return Math.abs(pose.arm.right.fore.y - pose.arm.left.fore.y);
    });
    expect(Math.max(...differences)).toBeGreaterThan(0.02);
  });

  it('looks at the screen while typing, and up at the visitor once in each cycle', () => {
    const reading = sampleGesture('type', 1, 0, createGesturePose());
    expect(reading.head.pitch).toBeGreaterThan(TYPE_HEAD_DOWN - 0.02);
    expect(typeLookUp(1)).toBe(0);

    // The look up peaks at 82% of the cycle.
    const peak = TYPE_LOOK_CYCLE_S * 0.82;
    expect(typeLookUp(peak)).toBeCloseTo(1, 6);
    const lookingUp = sampleGesture('type', peak, 0, createGesturePose());
    expect(lookingUp.head.pitch).toBeLessThan(TYPE_HEAD_UP + 0.02);

    // It rises and falls smoothly, repeats every cycle, and never leaves 0..1.
    expect(typeLookUp(TYPE_LOOK_CYCLE_S * 0.72)).toBeCloseTo(0, 6);
    expect(typeLookUp(TYPE_LOOK_CYCLE_S * 0.77)).toBeGreaterThan(0.5);
    expect(typeLookUp(TYPE_LOOK_CYCLE_S * 0.93)).toBe(0);
    expect(typeLookUp(peak + TYPE_LOOK_CYCLE_S * 3)).toBeCloseTo(1, 6);
    for (let t = 0; t < TYPE_LOOK_CYCLE_S; t += 0.05) {
      expect(typeLookUp(t)).toBeGreaterThanOrEqual(0);
      expect(typeLookUp(t)).toBeLessThanOrEqual(1);
    }
  });

  it('resets weights when switching gesture on the same pose object', () => {
    const pose = createGesturePose();
    sampleGesture('type', 1, 0, pose);
    sampleGesture('wave', 1, 0, pose);
    expect(pose.weight.left).toBe(0);
  });
});
