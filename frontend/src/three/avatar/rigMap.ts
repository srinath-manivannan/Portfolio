import type { Object3D } from 'three';

/**
 * Finds the standard humanoid bones in a loaded model, whatever naming the
 * exporter used (Avaturn / MetaPerson: "RightArm"; Mixamo: "mixamorig:RightArm").
 */

export type BoneKey =
  | 'hips'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'leftShoulder'
  | 'leftArm'
  | 'leftForeArm'
  | 'leftHand'
  | 'leftHandTip'
  | 'rightShoulder'
  | 'rightArm'
  | 'rightForeArm'
  | 'rightHand'
  | 'rightHandTip';

const CANDIDATES: Record<BoneKey, string[]> = {
  hips: ['hips', 'pelvis'],
  spine: ['spine'],
  chest: ['spine2', 'upperchest', 'chest', 'spine1'],
  neck: ['neck'],
  head: ['head'],
  leftShoulder: ['leftshoulder'],
  leftArm: ['leftarm', 'leftupperarm'],
  leftForeArm: ['leftforearm', 'leftlowerarm'],
  leftHand: ['lefthand'],
  leftHandTip: ['lefthandmiddle1', 'lefthandmiddle2', 'lefthandindex1'],
  rightShoulder: ['rightshoulder'],
  rightArm: ['rightarm', 'rightupperarm'],
  rightForeArm: ['rightforearm', 'rightlowerarm'],
  rightHand: ['righthand'],
  rightHandTip: ['righthandmiddle1', 'righthandmiddle2', 'righthandindex1'],
};

/** "mixamorig:RightArm", "mixamorig1RightArm", "Right_Arm" → "rightarm". */
export function normaliseBoneName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/^mixamorig\d*[:_]?/, '')
    .replace(/[\s_.\-:]/g, '');
}

export type RigBones = Partial<Record<BoneKey, Object3D>>;

export function mapRigBones(root: Object3D): RigBones {
  const byName = new Map<string, Object3D>();
  root.traverse((obj) => {
    const key = normaliseBoneName(obj.name);
    if (key && !byName.has(key)) byName.set(key, obj);
  });
  const bones: RigBones = {};
  (Object.keys(CANDIDATES) as BoneKey[]).forEach((key) => {
    const hit = CANDIDATES[key].map((name) => byName.get(name)).find((obj) => obj !== undefined);
    if (hit) bones[key] = hit;
  });
  return bones;
}

export const ARM_BONE_KEYS = {
  left: { upper: 'leftArm', fore: 'leftForeArm', hand: 'leftHand', tip: 'leftHandTip' },
  right: { upper: 'rightArm', fore: 'rightForeArm', hand: 'rightHand', tip: 'rightHandTip' },
} as const satisfies Record<'left' | 'right', Record<'upper' | 'fore' | 'hand' | 'tip', BoneKey>>;

export type ArmSide = keyof typeof ARM_BONE_KEYS;
