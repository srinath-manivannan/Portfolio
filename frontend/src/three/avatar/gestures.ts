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
    const tapR = Math.sin(t * 11) * TYPE_TAP;
    const tapL = Math.sin(t * 11 + 1.9) * TYPE_TAP;
    // Each hand also wanders a little across the keys, at its own pace.
    const reachR = Math.sin(t * 1.3) * TYPE_REACH;
    const reachL = Math.sin(t * 1.7 + 1) * TYPE_REACH;
    out.weight.left = 1;
    out.weight.right = 1;
    // Elbows at the sides, forearms forward and turned in toward each other, palms down:
    // the hands meet over the keyboard instead of resting on the desk beside the laptop.
    setArm(out.arm.right, 'right', -0.1, -0.95, 0.28, TYPE_FOREARM_IN + reachR, -0.1 + tapR, 0.83, -1.35);
    setArm(out.arm.left, 'left', -0.1, -0.95, 0.28, TYPE_FOREARM_IN + reachL, -0.1 + tapL, 0.83, -1.35);
    // Eyes on the screen; once in each cycle he looks up at the visitor for a moment.
    out.head.pitch = TYPE_HEAD_DOWN - typeLookUp(t) * (TYPE_HEAD_DOWN - TYPE_HEAD_UP) + Math.sin(t * 0.9) * 0.012;
  }
  return out;
}

/** How far the forearms turn inward while typing (share of the forearm direction, before scaling). */
export const TYPE_FOREARM_IN = 0.54;
const TYPE_TAP = 0.03;
const TYPE_REACH = 0.035;
/** Head pitch while reading the screen, and while looking up at the visitor (radians, down is positive). */
export const TYPE_HEAD_DOWN = 0.17;
export const TYPE_HEAD_UP = 0.02;
/** One look at the visitor per this many seconds of typing. */
export const TYPE_LOOK_CYCLE_S = 9;

/** 0 while he reads the screen, rising smoothly to 1 and back while he looks up (about 1.8 s per cycle). */
export function typeLookUp(t: number): number {
  const phase = (((t % TYPE_LOOK_CYCLE_S) + TYPE_LOOK_CYCLE_S) % TYPE_LOOK_CYCLE_S) / TYPE_LOOK_CYCLE_S;
  if (phase < 0.72 || phase > 0.92) return 0;
  return Math.sin(((phase - 0.72) / 0.2) * Math.PI);
}
