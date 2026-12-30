import { Vector3 } from 'three';
import type { ArmTarget } from '@/three/avatar/poseMath';
import type { ArmSide } from '@/three/avatar/rigMap';

/**
 * Gestures written as directions in avatar space.
 * The avatar faces +Z, its right arm is on -X, up is +Y.
 */

export type GestureId = 'idle' | 'wave' | 'present' | 'type';

export interface HeadOffset {
  yaw: number;
  pitch: number;
}

export interface GesturePose {
  /** Blend weight per arm: 0 keeps the idle animation, 1 uses the target. */
  weight: Record<ArmSide, number>;
  arm: Record<ArmSide, ArmTarget>;
  head: HeadOffset;
}

function makeTarget(): ArmTarget {
  return { upper: new Vector3(0, -1, 0), fore: new Vector3(0, -1, 0), twist: 0 };
}

export function createGesturePose(): GesturePose {
  return {
    weight: { left: 0, right: 0 },
    arm: { left: makeTarget(), right: makeTarget() },
    head: { yaw: 0, pitch: 0 },
  };
}

/** Sets a target for the right arm; the left arm gets the mirror image. */
function setArm(target: ArmTarget, side: ArmSide, ux: number, uy: number, uz: number, fx: number, fy: number, fz: number, twist: number): void {
  const mirror = side === 'right' ? 1 : -1;
  target.upper.set(ux * mirror, uy, uz).normalize();
  target.fore.set(fx * mirror, fy, fz).normalize();
  target.twist = twist * mirror;
}

/**
 * Fills `out` with the pose for a gesture at time `t` (seconds).
 * `energy` (0..1) adds a little extra movement, used while greeting or speaking.
 */
export function sampleGesture(gesture: GestureId, t: number, energy: number, out: GesturePose): GesturePose {
  out.weight.left = 0;
  out.weight.right = 0;
  out.head.yaw = 0;
  out.head.pitch = 0;

  if (gesture === 'wave') {
    const swing = Math.sin(t * 6.2) * (0.26 + 0.1 * energy);
    out.weight.right = 1;
    // Upper arm out to the side and a little up; forearm up, rocking left-right at the elbow.
    setArm(out.arm.right, 'right', -0.86, 0.14, 0.2, -0.16 + swing, 1, 0.14, 0.12);
    out.head.yaw = -0.05;
    out.head.pitch = -0.03 + Math.sin(t * 1.6) * 0.015;
  } else if (gesture === 'present') {
    const drift = Math.sin(t * 1.7);
    out.weight.right = 1;
    // Open hand raised in front of the chest, palm turned up: the gesture of explaining something.
    setArm(out.arm.right, 'right', -0.24, -0.92, 0.2, -0.3 + drift * 0.05, 0.5 + Math.sin(t * 2.3) * 0.05, 0.8, 1.0);
    out.head.yaw = -0.1 + drift * 0.04;
    out.head.pitch = 0.02;
  } else if (gesture === 'type') {
    const tapR = Math.sin(t * 11) * 0.035;
    const tapL = Math.sin(t * 11 + 1.9) * 0.035;
    out.weight.left = 1;
    out.weight.right = 1;
    // Both forearms forward and slightly inward, palms down, with small alternating taps.
    setArm(out.arm.right, 'right', -0.22, -0.9, 0.22, 0.12, -0.1 + tapR, 1, -1.35);
    setArm(out.arm.left, 'left', -0.22, -0.9, 0.22, 0.12, -0.1 + tapL, 1, -1.35);
    // Mostly looking at the visitor, with a glance down at the screen now and then.
    out.head.pitch = 0.03 + Math.max(0, Math.sin(t * 0.55)) * 0.09;
  }
  return out;
}
