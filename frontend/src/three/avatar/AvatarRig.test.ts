/**
 * The avatar runtime, run on a small hand-built skeleton. No graphics card is needed: the rig
 * only moves bones and face shapes, and three.js does that maths anywhere.
 */
import {
  AnimationClip,
  Bone,
  BoxGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';
import { AvatarRig, type AvatarFrameInput } from './AvatarRig';
import { mapRigBones, normaliseBoneName } from './rigMap';

function bone(name: string, x: number, y: number, z: number, parent?: Bone): Bone {
  const created = new Bone();
  created.name = name;
  created.position.set(x, y, z);
  parent?.add(created);
  return created;
}

/** A stick figure in a T-pose facing +Z, with the bone names an Avaturn export uses. */
function buildHumanoid(prefix = '') {
  const root = new Group();
  const hips = bone(`${prefix}Hips`, 0, 1, 0);
  root.add(hips);
  const spine = bone(`${prefix}Spine`, 0, 0.2, 0, hips);
  const chest = bone(`${prefix}Spine2`, 0, 0.2, 0, spine);
  const neck = bone(`${prefix}Neck`, 0, 0.15, 0, chest);
  const head = bone(`${prefix}Head`, 0, 0.1, 0, neck);
  const arms: Record<'Left' | 'Right', { upper: Bone; fore: Bone; hand: Bone }> = {
    Left: { upper: new Bone(), fore: new Bone(), hand: new Bone() },
    Right: { upper: new Bone(), fore: new Bone(), hand: new Bone() },
  };
  for (const [side, sign] of [['Left', 1], ['Right', -1]] as const) {
    const shoulder = bone(`${prefix}${side}Shoulder`, 0.08 * sign, 0.1, 0, chest);
    const upper = bone(`${prefix}${side}Arm`, 0.12 * sign, 0, 0, shoulder);
    const fore = bone(`${prefix}${side}ForeArm`, 0.28 * sign, 0, 0, upper);
    const hand = bone(`${prefix}${side}Hand`, 0.26 * sign, 0, 0, fore);
    bone(`${prefix}${side}HandMiddle1`, 0.08 * sign, 0, 0, hand);
    arms[side] = { upper, fore, hand };
  }
  // A body mesh so the model has a measurable height (feet at y = 0, top of head near 1.8).
  const body = new Mesh(new BoxGeometry(0.4, 1.8, 0.2), new MeshStandardMaterial({ name: 'Body' }));
  body.position.set(0, 0.9, 0);
  root.add(body);
  root.updateMatrixWorld(true);
  return { root, head, neck, arms, body };
}

function addFace(root: Group) {
  const face = new Mesh(new BoxGeometry(0.1, 0.1, 0.1), new MeshStandardMaterial({ name: 'Head_Skin' }));
  face.morphTargetDictionary = { eyeBlinkLeft: 0, eyeBlinkRight: 1, jawOpen: 2, mouthSmile: 3, browInnerUp: 4, unrelated: 5 };
  face.morphTargetInfluences = [0, 0, 0, 0, 0, 0];
  root.add(face);
  return face;
}

const frame = (overrides: Partial<AvatarFrameInput> = {}): AvatarFrameInput => ({
  dt: 1 / 60,
  t: 0,
  gesture: 'idle',
  speaking: false,
  energy: 0,
  lookYaw: 0,
  lookPitch: 0,
  stageYaw: 0,
  ...overrides,
});

/** Runs the rig for `seconds` at 60 frames a second. */
function run(rig: AvatarRig, seconds: number, overrides: Partial<AvatarFrameInput> = {}, startAt = 0): number {
  const frames = Math.round(seconds * 60);
  let t = startAt;
  for (let i = 0; i < frames; i += 1) {
    t += 1 / 60;
    rig.update(frame({ ...overrides, t }));
  }
  return t;
}

const worldY = (object: Bone): number => object.getWorldPosition(new Vector3()).y;

function headYaw(root: Group, head: Bone): number {
  root.updateMatrixWorld(true);
  const forward = new Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new Quaternion()));
  return Math.atan2(forward.x, forward.z);
}

describe('bone mapping', () => {
  it.each([
    ['RightArm', 'rightarm'],
    ['mixamorig:RightArm', 'rightarm'],
    ['mixamorig1RightArm', 'rightarm'],
    ['Right_Fore.Arm', 'rightforearm'],
    ['  Head ', 'head'],
  ])('reads "%s" as "%s"', (name, key) => {
    expect(normaliseBoneName(name)).toBe(key);
  });

  it('finds the standard bones under Avaturn and Mixamo names alike', () => {
    for (const prefix of ['', 'mixamorig:']) {
      const { root, head, arms } = buildHumanoid(prefix);
      const bones = mapRigBones(root);
      expect(bones.head).toBe(head);
      expect(bones.rightArm).toBe(arms.Right.upper);
      expect(bones.leftForeArm).toBe(arms.Left.fore);
      expect(bones.rightHand).toBe(arms.Right.hand);
      expect(bones.chest?.name).toBe(`${prefix}Spine2`);
    }
  });

  it('leaves out bones the model does not have instead of guessing', () => {
    const lonely = new Group();
    lonely.add(bone('Head', 0, 1, 0));
    const bones = mapRigBones(lonely);
    expect(Object.keys(bones)).toEqual(['head']);
  });
});

describe('AvatarRig', () => {
  it('measures the model and reports what it can animate', () => {
    const { root } = buildHumanoid();
    const rig = new AvatarRig(root, []);
    expect(rig.height).toBeCloseTo(1.8, 2);
    expect(rig.minY).toBeCloseTo(0, 5);
    expect(rig.hasFaceShapes).toBe(false);
    expect(rig.idleYaw).toBe(0);
  });

  it('a model with no usable bones still updates without failing', () => {
    const empty = new Group();
    empty.add(new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial()));
    const rig = new AvatarRig(empty, []);
    expect(() => run(rig, 0.2, { gesture: 'wave', speaking: true })).not.toThrow();
    expect(rig.handsMidpoint(new Vector3())).toBeNull();
  });

  it('waving raises the right hand well above its rest height', () => {
    const { root, arms } = buildHumanoid();
    const rig = new AvatarRig(root, []);
    const rest = worldY(arms.Right.hand);
    run(rig, 1.5, { gesture: 'wave', energy: 1 });
    root.updateMatrixWorld(true);
    expect(worldY(arms.Right.hand)).toBeGreaterThan(rest + 0.25);
  });

  it('arms settle back down after the gesture ends', () => {
    const { root, arms } = buildHumanoid();
    const rig = new AvatarRig(root, []);
    const t = run(rig, 1.5, { gesture: 'wave', energy: 1 });
    root.updateMatrixWorld(true);
    const raised = worldY(arms.Right.hand);
    run(rig, 3, { gesture: 'idle' }, t);
    root.updateMatrixWorld(true);
    expect(worldY(arms.Right.hand)).toBeLessThan(raised - 0.2);
  });

  it('typing brings both hands forward, in front of the body', () => {
    const { root, arms } = buildHumanoid();
    const rig = new AvatarRig(root, []);
    run(rig, 1.5, { gesture: 'type' });
    root.updateMatrixWorld(true);
    const mid = rig.handsMidpoint(new Vector3());
    expect(mid).not.toBeNull();
    expect(mid?.z ?? 0).toBeGreaterThan(0.1);
    expect(Math.abs(mid?.x ?? 1)).toBeLessThan(0.15);
    expect(arms.Left.hand.getWorldPosition(new Vector3()).z).toBeGreaterThan(0.1);
  });

  it('typing brings the hands together over the keyboard: closer to each other than the elbows are', () => {
    const { root, arms } = buildHumanoid();
    const rig = new AvatarRig(root, []);
    run(rig, 1.5, { gesture: 'type' });
    root.updateMatrixWorld(true);
    const at = (object: Bone): Vector3 => object.getWorldPosition(new Vector3());
    const betweenHands = at(arms.Left.hand).distanceTo(at(arms.Right.hand));
    const betweenElbows = at(arms.Left.fore).distanceTo(at(arms.Right.fore));
    const betweenShoulders = at(arms.Left.upper).distanceTo(at(arms.Right.upper));
    // Before this the hands rested as far apart as the shoulders, on the desk beside the laptop.
    expect(betweenHands).toBeLessThan(betweenElbows * 0.6);
    expect(betweenHands).toBeLessThan(betweenShoulders * 0.75);
    // And they stay in front of the elbows, at about elbow height.
    expect(at(arms.Right.hand).z).toBeGreaterThan(at(arms.Right.fore).z + 0.1);
    expect(Math.abs(at(arms.Right.hand).y - at(arms.Right.fore).y)).toBeLessThan(0.08);
  });

  it('the head turns toward where the visitor points, in the right direction', () => {
    const left = buildHumanoid();
    const rigLeft = new AvatarRig(left.root, []);
    run(rigLeft, 1.2, { lookYaw: 0.4 });
    const right = buildHumanoid();
    const rigRight = new AvatarRig(right.root, []);
    run(rigRight, 1.2, { lookYaw: -0.4 });
    expect(headYaw(left.root, left.head)).toBeGreaterThan(0.2);
    expect(headYaw(right.root, right.head)).toBeLessThan(-0.2);
  });

  it('never turns the head further than a neck can, however far the pointer is', () => {
    const { root, head } = buildHumanoid();
    const rig = new AvatarRig(root, []);
    run(rig, 3, { lookYaw: 3 });
    const yaw = headYaw(root, head);
    expect(yaw).toBeGreaterThan(0.4);
    expect(yaw).toBeLessThanOrEqual(0.76);
  });

  it('keeps looking at the visitor when the stage itself is turned', () => {
    const { root, head } = buildHumanoid();
    const rig = new AvatarRig(root, []);
    // The stage is turned 0.5 rad; the head must turn back by about that much.
    run(rig, 2, { stageYaw: 0.5 });
    expect(headYaw(root, head)).toBeLessThan(-0.3);
  });

  it('face shapes: a resting smile, an open mouth only while speaking, and blinks', () => {
    const { root } = buildHumanoid();
    const face = addFace(root);
    const rig = new AvatarRig(root, [], { expression: { smile: 0.75, brow: 0.6 } });
    expect(rig.hasFaceShapes).toBe(true);
    const influences = face.morphTargetInfluences as number[];

    let t = run(rig, 2, {});
    expect(influences[3]).toBeGreaterThan(0.6); // smile
    expect(influences[4]).toBeGreaterThan(0.5); // brow
    expect(influences[2]).toBeLessThan(0.02); // mouth closed
    expect(influences[5]).toBe(0); // a shape the rig does not know is left alone

    t = run(rig, 1, { speaking: true }, t);
    expect(influences[2]).toBeGreaterThan(0.1);
    t = run(rig, 1.5, { speaking: false }, t);
    expect(influences[2]).toBeLessThan(0.05);

    // A blink happens near the end of each 3.8 s cycle, on both eyes.
    let peak = 0;
    for (let i = 0; i < 240; i += 1) {
      t += 1 / 60;
      rig.update(frame({ t }));
      peak = Math.max(peak, influences[0] ?? 0);
    }
    expect(peak).toBeGreaterThan(0.5);
    expect(influences[0]).toBeCloseTo(influences[1] ?? -1, 5);
  });

  it('a greeting widens the smile', () => {
    const calm = buildHumanoid();
    const calmFace = addFace(calm.root);
    run(new AvatarRig(calm.root, [], { expression: { smile: 0.4, brow: 0.3 } }), 3, { energy: 0 });
    const happy = buildHumanoid();
    const happyFace = addFace(happy.root);
    run(new AvatarRig(happy.root, [], { expression: { smile: 0.4, brow: 0.3 } }), 3, { energy: 1 });
    expect((happyFace.morphTargetInfluences as number[])[3]).toBeGreaterThan(
      ((calmFace.morphTargetInfluences as number[])[3] ?? 0) + 0.15,
    );
  });

  it('tints only the hair, and turns see-through hair cards into cut-outs', () => {
    const { root, body } = buildHumanoid();
    const hairMaterial = new MeshStandardMaterial({ name: 'Hair_Cards', color: 0xffffff, transparent: true });
    const hair = new Mesh(new BoxGeometry(0.2, 0.1, 0.2), hairMaterial);
    root.add(hair);
    new AvatarRig(root, [], { hairTint: '#808080' });

    expect(hairMaterial.color.r).toBeLessThan(0.5);
    expect((body.material as MeshStandardMaterial).color.r).toBe(1);
    expect(hairMaterial.transparent).toBe(false);
    expect(hairMaterial.alphaTest).toBeCloseTo(0.08, 5);
    expect(hair.frustumCulled).toBe(false);
    expect(hair.castShadow).toBe(true);
  });

  it('plays the idle clip, measures the angle it stands at, and stops cleanly', () => {
    const { root } = buildHumanoid();
    const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.35);
    const idle = new AnimationClip('Idle_Breathing', 2, [
      new QuaternionKeyframeTrack('Hips.quaternion', [0, 2], [...turn.toArray(), ...turn.toArray()]),
    ]);
    const other = new AnimationClip('Dance', 2, []);
    const rig = new AvatarRig(root, [other, idle]);
    expect(rig.idleYaw).toBeCloseTo(0.35, 2);
    expect(() => run(rig, 0.5)).not.toThrow();
    expect(() => rig.dispose()).not.toThrow();
  });
});
