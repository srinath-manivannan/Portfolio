import { describe, expect, it } from 'vitest';
import { Object3D, Quaternion, Vector3 } from 'three';
import { addYawPitch, boneDirection, captureArmRest, damp, frameFrom, solveArm } from '@/three/avatar/poseMath';
import { mapRigBones, normaliseBoneName } from '@/three/avatar/rigMap';

/** Minimal T-pose right arm: shoulder at the origin, bones along -X, awkward local axes. */
function buildRightArm(extraParentTwist = 0) {
  const root = new Object3D();
  const shoulder = new Object3D();
  // Give the parent an arbitrary rotation so the test proves axis independence.
  shoulder.quaternion.setFromAxisAngle(new Vector3(1, 0.3, 0.2).normalize(), extraParentTwist);
  root.add(shoulder);
  const inv = shoulder.quaternion.clone().invert();
  const place = (parent: Object3D, worldOffset: Vector3, parentWorldInv: Quaternion) => {
    const bone = new Object3D();
    bone.position.copy(worldOffset.clone().applyQuaternion(parentWorldInv));
    parent.add(bone);
    return bone;
  };
  const upper = place(shoulder, new Vector3(-0.15, 0, 0), inv);
  const fore = place(upper, new Vector3(-0.27, 0, 0), inv);
  const hand = place(fore, new Vector3(-0.25, 0, 0), inv);
  root.updateMatrixWorld(true);
  return { root, upper, fore, hand };
}

const worldPos = (o: Object3D) => new Vector3().setFromMatrixPosition(o.matrixWorld);

describe('frameFrom', () => {
  it('builds a right-handed orthonormal frame even when the hint is parallel', () => {
    const q = frameFrom(new Vector3(0, 1, 0), new Vector3(0, 1, 0));
    const x = new Vector3(1, 0, 0).applyQuaternion(q);
    const y = new Vector3(0, 1, 0).applyQuaternion(q);
    expect(x.distanceTo(new Vector3(0, 1, 0))).toBeLessThan(1e-6);
    expect(Math.abs(x.dot(y))).toBeLessThan(1e-6);
    expect(y.length()).toBeCloseTo(1, 6);
  });
});

describe('solveArm', () => {
  it.each([0, 0.9])('points both arm bones along the requested directions (parent twist %s)', (twist) => {
    const { root, upper, fore, hand } = buildRightArm(twist);
    const rest = captureArmRest(upper, fore, hand, 'right', new Quaternion());
    const upDir = new Vector3(-0.3, -0.9, 0.2).normalize();
    const foreDir = new Vector3(-0.1, 0.4, 0.9).normalize();
    solveArm(root, upper, fore, rest, { upper: upDir, fore: foreDir }, 1);
    expect(boneDirection(upper, fore).distanceTo(upDir)).toBeLessThan(1e-5);
    expect(boneDirection(fore, hand).distanceTo(foreDir)).toBeLessThan(1e-5);
  });

  it('raises the hand above the shoulder for a wave and keeps bone lengths', () => {
    const { root, upper, fore, hand } = buildRightArm(0.4);
    const rest = captureArmRest(upper, fore, hand, 'right', new Quaternion());
    solveArm(
      root,
      upper,
      fore,
      rest,
      { upper: new Vector3(-0.8, 0.25, 0.1).normalize(), fore: new Vector3(-0.15, 1, 0.1).normalize() },
      1,
    );
    expect(worldPos(hand).y).toBeGreaterThan(worldPos(upper).y + 0.2);
    expect(worldPos(fore).distanceTo(worldPos(upper))).toBeCloseTo(0.27, 5);
    expect(worldPos(hand).distanceTo(worldPos(fore))).toBeCloseTo(0.25, 5);
  });

  it('turns the palm to face forward when the forearm is raised (natural elbow hinge)', () => {
    const { root, upper, fore, hand } = buildRightArm(0);
    const rest = captureArmRest(upper, fore, hand, 'right', new Quaternion());
    // Palm normal in the T-pose rest is straight down; remember it in the hand's local frame.
    const palmLocal = new Vector3(0, -1, 0).applyQuaternion(hand.getWorldQuaternion(new Quaternion()).invert());
    solveArm(root, upper, fore, rest, { upper: new Vector3(-1, 0, 0), fore: new Vector3(0, 1, 0) }, 1);
    const palmNow = palmLocal.clone().applyQuaternion(hand.getWorldQuaternion(new Quaternion()));
    expect(palmNow.z).toBeGreaterThan(0.99);
  });

  it('follows the avatar when the whole avatar is rotated', () => {
    const { root, upper, fore, hand } = buildRightArm(0.2);
    const rest = captureArmRest(upper, fore, hand, 'right', new Quaternion());
    root.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
    root.updateMatrixWorld(true);
    const dirAvatar = new Vector3(0, -1, 0);
    solveArm(root, upper, fore, rest, { upper: dirAvatar, fore: new Vector3(0, -0.8, 0.6).normalize() }, 1);
    // "Forward" for the avatar (+Z) is world +X after a quarter turn.
    const fwd = boneDirection(fore, hand);
    expect(fwd.x).toBeCloseTo(0.6, 4);
    expect(fwd.y).toBeCloseTo(-0.8, 4);
  });

  it('blends part of the way with a partial weight and does nothing at zero', () => {
    const { root, upper, fore, hand } = buildRightArm(0);
    const rest = captureArmRest(upper, fore, hand, 'right', new Quaternion());
    const before = boneDirection(upper, fore).clone();
    const down = new Vector3(0, -1, 0);
    solveArm(root, upper, fore, rest, { upper: down, fore: down }, 0);
    expect(boneDirection(upper, fore).distanceTo(before)).toBeLessThan(1e-9);
    solveArm(root, upper, fore, rest, { upper: down, fore: down }, 0.5);
    const mid = boneDirection(upper, fore);
    expect(mid.angleTo(before)).toBeCloseTo(Math.PI / 4, 3);
  });
});

describe('addYawPitch', () => {
  it('turns a forward-facing bone toward the side by the yaw angle', () => {
    const root = new Object3D();
    const head = new Object3D();
    head.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), 0.5); // arbitrary local frame
    root.add(head);
    root.updateMatrixWorld(true);
    const forwardLocal = new Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new Quaternion()).invert());
    addYawPitch(root, head, 0.4, 0);
    const forward = forwardLocal.applyQuaternion(head.getWorldQuaternion(new Quaternion()));
    expect(forward.x).toBeCloseTo(Math.sin(0.4), 5);
    expect(forward.z).toBeCloseTo(Math.cos(0.4), 5);
  });

  it('looks up with a negative pitch', () => {
    const root = new Object3D();
    const head = new Object3D();
    root.add(head);
    root.updateMatrixWorld(true);
    addYawPitch(root, head, 0, -0.3);
    const forward = new Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new Quaternion()));
    expect(forward.y).toBeGreaterThan(0.29);
  });
});

describe('damp', () => {
  it('is frame-rate independent', () => {
    const oneStep = damp(8, 0.032);
    const twoSteps = 1 - (1 - damp(8, 0.016)) ** 2;
    expect(oneStep).toBeCloseTo(twoSteps, 10);
  });
});

describe('rig mapping', () => {
  it('normalises exporter prefixes and separators', () => {
    expect(normaliseBoneName('mixamorig:RightArm')).toBe('rightarm');
    expect(normaliseBoneName('mixamorig1RightForeArm')).toBe('rightforearm');
    expect(normaliseBoneName('Right_Hand')).toBe('righthand');
    expect(normaliseBoneName('Spine2')).toBe('spine2');
  });

  it('finds bones under either naming scheme', () => {
    const make = (names: string[]) => {
      const root = new Object3D();
      names.forEach((n) => {
        const o = new Object3D();
        o.name = n;
        root.add(o);
      });
      return mapRigBones(root);
    };
    const avaturn = make(['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'RightArm', 'RightForeArm', 'RightHand', 'RightHandMiddle1']);
    expect(avaturn.rightArm?.name).toBe('RightArm');
    expect(avaturn.chest?.name).toBe('Spine2');
    expect(avaturn.rightHandTip?.name).toBe('RightHandMiddle1');
    const mixamo = make(['mixamorig:Hips', 'mixamorig:LeftArm', 'mixamorig:LeftForeArm', 'mixamorig:LeftHand']);
    expect(mixamo.leftArm?.name).toBe('mixamorig:LeftArm');
    expect(mixamo.rightArm).toBeUndefined();
  });
});
