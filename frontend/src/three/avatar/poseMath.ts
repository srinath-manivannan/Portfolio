import { Matrix4, Quaternion, Vector3, type Object3D } from 'three';

/**
 * Rig-independent pose maths.
 *
 * Poses are described by directions in avatar space ("upper arm points down and a
 * little forward"), never by per-bone Euler angles, so the same gesture works on
 * any humanoid rig regardless of how its bone axes are oriented.
 */

const _m = new Matrix4();
const _x = new Vector3();
const _y = new Vector3();
const _z = new Vector3();

/** Orthonormal frame whose X axis is `dir` and whose Y axis is `hint` made perpendicular to it. */
export function frameFrom(dir: Vector3, hint: Vector3, out: Quaternion = new Quaternion()): Quaternion {
  _x.copy(dir).normalize();
  _y.copy(hint).addScaledVector(_x, -hint.dot(_x));
  if (_y.lengthSq() < 1e-10) {
    // Hint is parallel to the direction: pick any stable perpendicular.
    _y.set(0, 1, 0).addScaledVector(_x, -_x.y);
    if (_y.lengthSq() < 1e-10) _y.set(0, 0, 1).addScaledVector(_x, -_x.z);
  }
  _y.normalize();
  _z.crossVectors(_x, _y);
  _m.makeBasis(_x, _y, _z);
  return out.setFromRotationMatrix(_m);
}

/** World-space direction from a bone to its child. */
export function boneDirection(bone: Object3D, child: Object3D, out: Vector3 = new Vector3()): Vector3 {
  const a = new Vector3().setFromMatrixPosition(bone.matrixWorld);
  return out.setFromMatrixPosition(child.matrixWorld).sub(a).normalize();
}

/** Rest-pose data of one arm, expressed in avatar space. */
export interface ArmRest {
  upperDir: Vector3;
  foreDir: Vector3;
  /** Elbow hinge axis: flexing about it brings the forearm forward. */
  hinge: Vector3;
  upperQuat: Quaternion;
  foreQuat: Quaternion;
  /** Inverse of the rest frame built from (upperDir, hinge) and (foreDir, hinge). */
  upperFrameInv: Quaternion;
  foreFrameInv: Quaternion;
}

const UP = new Vector3(0, 1, 0);

/**
 * Captures an arm's rest pose. Call once, before any animation plays, with all
 * world matrices up to date. `avatarQuatInv` is the inverse world rotation of the
 * avatar root, so the stored values are independent of how the avatar is placed.
 */
export function captureArmRest(
  upper: Object3D,
  fore: Object3D,
  hand: Object3D,
  side: 'left' | 'right',
  avatarQuatInv: Quaternion,
): ArmRest {
  const upperDir = boneDirection(upper, fore).applyQuaternion(avatarQuatInv);
  const foreDir = boneDirection(fore, hand).applyQuaternion(avatarQuatInv);
  // In a T- or A-pose with palms down, the elbow folds the forearm forward:
  // the hinge is "up" for the right arm and "down" for the left, made perpendicular to the arm.
  const hinge = UP.clone().multiplyScalar(side === 'right' ? 1 : -1);
  hinge.addScaledVector(upperDir, -hinge.dot(upperDir)).normalize();
  const upperQuat = avatarQuatInv.clone().multiply(upper.getWorldQuaternion(new Quaternion()));
  const foreQuat = avatarQuatInv.clone().multiply(fore.getWorldQuaternion(new Quaternion()));
  return {
    upperDir,
    foreDir,
    hinge,
    upperQuat,
    foreQuat,
    upperFrameInv: frameFrom(upperDir, hinge).invert(),
    foreFrameInv: frameFrom(foreDir, hinge).invert(),
  };
}

export interface ArmTarget {
  /** Direction of the upper arm (shoulder to elbow), avatar space. */
  upper: Vector3;
  /** Direction of the forearm (elbow to wrist), avatar space. */
  fore: Vector3;
  /** Extra forearm twist in radians (positive turns the palm outward). */
  twist?: number;
}

const _avatarQ = new Quaternion();
const _parentQ = new Quaternion();
const _target = new Quaternion();
const _frame = new Quaternion();
const _hinge = new Vector3();
const _swing = new Quaternion();
const _twist = new Quaternion();
const _dir = new Vector3();
const _goal = new Quaternion();

function setWorldQuaternion(bone: Object3D, world: Quaternion, weight: number): void {
  const parent = bone.parent;
  if (parent) {
    parent.getWorldQuaternion(_parentQ).invert();
    _target.copy(_parentQ).multiply(world);
  } else {
    _target.copy(world);
  }
  if (weight >= 1) bone.quaternion.copy(_target);
  else bone.quaternion.slerp(_target, weight);
  bone.updateMatrixWorld(true);
}

/**
 * Poses an arm so the upper arm and forearm point along the target directions,
 * with the elbow bending about its natural hinge (so the hand turns the way a
 * real arm would). `weight` blends from the current (animated) pose to the target.
 */
export function solveArm(
  avatarRoot: Object3D,
  upper: Object3D,
  fore: Object3D,
  rest: ArmRest,
  target: ArmTarget,
  weight: number,
): void {
  if (weight <= 0) return;
  avatarRoot.getWorldQuaternion(_avatarQ);

  // Hinge axis of the bent elbow; for a straight arm, carry the rest hinge along.
  _hinge.crossVectors(target.upper, target.fore);
  if (_hinge.lengthSq() < 1e-6) {
    _swing.setFromUnitVectors(rest.upperDir, _dir.copy(target.upper).normalize());
    _hinge.copy(rest.hinge).applyQuaternion(_swing);
  }
  _hinge.normalize();

  // Upper arm: rest frame -> target frame, applied to the rest orientation.
  frameFrom(target.upper, _hinge, _frame).multiply(rest.upperFrameInv).multiply(rest.upperQuat);
  setWorldQuaternion(upper, _goal.copy(_avatarQ).multiply(_frame), weight);

  // Forearm: same hinge, its own direction, plus optional twist about its axis.
  frameFrom(target.fore, _hinge, _frame).multiply(rest.foreFrameInv).multiply(rest.foreQuat);
  if (target.twist) {
    _twist.setFromAxisAngle(_dir.copy(target.fore).normalize(), target.twist);
    _frame.premultiply(_twist);
  }
  setWorldQuaternion(fore, _goal.copy(_avatarQ).multiply(_frame), weight);
}

const _yaw = new Quaternion();
const _pitch = new Quaternion();
const _axis = new Vector3();
const _world = new Quaternion();

/**
 * Turns a bone by a yaw (about the avatar's up axis) and pitch (about its right
 * axis) on top of whatever the animation set this frame.
 */
export function addYawPitch(avatarRoot: Object3D, bone: Object3D, yaw: number, pitch: number): void {
  if (yaw === 0 && pitch === 0) return;
  avatarRoot.getWorldQuaternion(_avatarQ);
  _yaw.setFromAxisAngle(_axis.set(0, 1, 0).applyQuaternion(_avatarQ), yaw);
  _pitch.setFromAxisAngle(_axis.set(1, 0, 0).applyQuaternion(_avatarQ), pitch);
  bone.getWorldQuaternion(_world);
  setWorldQuaternion(bone, _goal.copy(_yaw).multiply(_pitch).multiply(_world), 1);
}

/** Frame-rate independent smoothing factor: fraction to move this frame. */
export function damp(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}
