import { describe, expect, it } from 'vitest';
import { createGesturePose, sampleGesture, type GestureId } from '@/three/avatar/gestures';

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
    // Mostly up toward the visitor, with a glance down at the screen now and then.
    expect(pose.head.pitch).toBeCloseTo(0.03, 6);
    const glance = sampleGesture('type', Math.PI / 2 / 0.55, 0, createGesturePose());
    expect(glance.head.pitch).toBeCloseTo(0.12, 6);
  });

  it('resets weights when switching gesture on the same pose object', () => {
    const pose = createGesturePose();
    sampleGesture('type', 1, 0, pose);
    sampleGesture('wave', 1, 0, pose);
    expect(pose.weight.left).toBe(0);
  });
});
