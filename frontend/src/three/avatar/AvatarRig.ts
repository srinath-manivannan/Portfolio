import {
  AnimationMixer,
  Box3,
  Color,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type AnimationClip,
  type ColorRepresentation,
  type Material,
  type Object3D,
} from 'three';
import { createGesturePose, sampleGesture, type GestureId, type GesturePose } from '@/three/avatar/gestures';
import { addYawPitch, captureArmRest, damp, solveArm, type ArmRest, type ArmTarget } from '@/three/avatar/poseMath';
import { ARM_BONE_KEYS, mapRigBones, type ArmSide, type RigBones } from '@/three/avatar/rigMap';

export interface AvatarFrameInput {
  /** Seconds since the last frame (already clamped). */
  dt: number;
  /** Seconds since the scene started. */
  t: number;
  gesture: GestureId;
  speaking: boolean;
  /** 0..1 extra liveliness (greeting, speaking). */
  energy: number;
  /** Where to look, in radians, relative to straight at the camera. */
  lookYaw: number;
  lookPitch: number;
  /** Current turn of the whole avatar about the up axis (radians), so the head can compensate. */
  stageYaw: number;
}

interface MorphRef {
  mesh: Mesh;
  index: number;
  kind: 'blink' | 'mouth' | 'smile' | 'brow';
}

/** Resting expression, 0..1 for each face shape the model has. */
export interface AvatarExpression {
  smile: number;
  brow: number;
}

export interface AvatarRigOptions {
  /**
   * Colour multiplied into the hair texture (for example to turn brown hair black).
   * Applied to materials whose name contains "hair".
   */
  hairTint?: ColorRepresentation | null;
  /** Resting smile and brow lift. Ignored when the model has no such face shapes. */
  expression?: AvatarExpression;
}

const DEFAULT_EXPRESSION: AvatarExpression = { smile: 0.7, brow: 0.6 };
const UP = new Vector3(0, 1, 0);

const SIDES: ArmSide[] = ['left', 'right'];
const MAX_YAW = 0.75;
const MAX_PITCH = 0.32;
/** Chin slightly up: reads as confident and keeps the eyes toward the visitor. */
const BASE_PITCH = -0.07;
/** How strongly the head is pulled toward its target (1 = ignore the animation's own head motion). */
const HEAD_FOLLOW = 0.88;
const FORWARD = new Vector3(0, 0, 1);
const _fwd = new Vector3();
const _q = new Quaternion();
const _a = new Vector3();
const _b = new Vector3();

function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function copyTarget(from: ArmTarget, to: ArmTarget): void {
  to.upper.copy(from.upper);
  to.fore.copy(from.fore);
  to.twist = from.twist ?? 0;
}

/**
 * Runtime for one rigged humanoid: plays the model's own idle animation and
 * layers code-driven gestures, head look and (when the model has face shapes)
 * blinking and mouth movement on top of it.
 */
export class AvatarRig {
  readonly root: Object3D;
  /** Model height and lowest point in its own units, measured in the rest pose. */
  readonly height: number;
  readonly minY: number;
  readonly hasFaceShapes: boolean;
  /** Average turn of the body in the idle animation; rotate the stage by the negative to face front. */
  readonly idleYaw: number;

  private readonly mixer: AnimationMixer | null;
  private readonly bones: RigBones;
  private readonly armRest: Partial<Record<ArmSide, ArmRest>> = {};
  private readonly morphs: MorphRef[] = [];
  private readonly weights: Record<ArmSide, number> = { left: 0, right: 0 };
  private readonly smoothed: Record<ArmSide, ArmTarget>;
  private readonly aimed: ArmTarget = { upper: new Vector3(), fore: new Vector3(), twist: 0 };
  private readonly expression: AvatarExpression;
  private energyLevel = 0;
  private readonly sampled: GesturePose = createGesturePose();
  private readonly look = { yaw: 0, pitch: 0 };
  private readonly avatarQuatInv = new Quaternion();
  private readonly headRestInv: Quaternion | null;
  private speakLevel = 0;
  private seeded = false;
  private seededLook = false;
  /** Rest rotation of every bone the rig moves; used only when the model has no animation. */
  private readonly restPose: Array<{ bone: Object3D; rest: Quaternion }> = [];

  constructor(root: Object3D, clips: AnimationClip[], options: AvatarRigOptions = {}) {
    this.root = root;
    this.expression = options.expression ?? DEFAULT_EXPRESSION;
    root.updateMatrixWorld(true);

    const bounds = new Box3().setFromObject(root);
    this.height = Math.max(bounds.max.y - bounds.min.y, 0.01);
    this.minY = bounds.min.y;

    this.bones = mapRigBones(root);
    const avatarQuatInv = root.getWorldQuaternion(new Quaternion()).invert();
    this.headRestInv = this.bones.head
      ? avatarQuatInv.clone().multiply(this.bones.head.getWorldQuaternion(new Quaternion())).invert()
      : null;
    SIDES.forEach((side) => {
      const keys = ARM_BONE_KEYS[side];
      const upper = this.bones[keys.upper];
      const fore = this.bones[keys.fore];
      const hand = this.bones[keys.hand];
      if (upper && fore && hand) {
        this.armRest[side] = captureArmRest(upper, fore, hand, side, avatarQuatInv);
      }
    });
    this.smoothed = {
      left: { upper: new Vector3(0, -1, 0), fore: new Vector3(0, -1, 0), twist: 0 },
      right: { upper: new Vector3(0, -1, 0), fore: new Vector3(0, -1, 0), twist: 0 },
    };
    const moved = [
      this.bones.neck,
      this.bones.head,
      ...SIDES.flatMap((side) => [this.bones[ARM_BONE_KEYS[side].upper], this.bones[ARM_BONE_KEYS[side].fore]]),
    ];
    moved.forEach((target) => {
      if (target) this.restPose.push({ bone: target, rest: target.quaternion.clone() });
    });

    root.traverse((obj) => {
      if (!(obj instanceof Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = false;
      // Skinned meshes move away from their rest-pose bounds; never cull them by mistake.
      obj.frustumCulled = false;
      const materials: Material[] = Array.isArray(obj.material) ? obj.material : [obj.material];
      materials.forEach((mat) => {
        if (mat.transparent) {
          // Hair cards: MSAA coverage keeps soft strand edges and sorts correctly from every angle.
          mat.transparent = false;
          mat.alphaTest = 0.08;
          mat.alphaToCoverage = true;
          mat.depthWrite = true;
          mat.needsUpdate = true;
        }
        if (options.hairTint && mat instanceof MeshStandardMaterial && /hair/i.test(`${mat.name} ${obj.name}`)) {
          mat.color.multiply(new Color(options.hairTint));
        }
      });
      const dict = obj.morphTargetDictionary;
      if (dict && obj.morphTargetInfluences) {
        Object.entries(dict).forEach(([name, index]) => {
          if (/^(eyeblink(left|right)|blink)$/i.test(name)) this.morphs.push({ mesh: obj, index, kind: 'blink' });
          else if (/^(jawopen|mouthopen|viseme_aa)$/i.test(name)) this.morphs.push({ mesh: obj, index, kind: 'mouth' });
          else if (/^mouthsmile(left|right)?$/i.test(name)) this.morphs.push({ mesh: obj, index, kind: 'smile' });
          else if (/^(browup|browinnerup|browouterup(left|right))$/i.test(name)) this.morphs.push({ mesh: obj, index, kind: 'brow' });
        });
      }
    });
    this.hasFaceShapes = this.morphs.length > 0;

    const idle = clips.find((clip) => /idle|breath|stand/i.test(clip.name)) ?? clips[0];
    if (idle) {
      this.mixer = new AnimationMixer(root);
      this.mixer.clipAction(idle).play();
      // Many idle clips stand at an angle; measure it so the stage can turn the body to the front.
      let sum = 0;
      const samples = 6;
      for (let i = 0; i < samples; i += 1) {
        this.mixer.setTime((idle.duration * i) / samples);
        root.updateMatrixWorld(true);
        sum += this.bodyYaw();
      }
      this.idleYaw = sum / samples;
      this.mixer.setTime(0);
      root.updateMatrixWorld(true);
    } else {
      this.mixer = null;
      this.idleYaw = 0;
    }
  }

  /** Turn of the shoulder line about the up axis, in avatar space (0 = facing +Z). */
  private bodyYaw(): number {
    const left = this.bones.leftArm;
    const right = this.bones.rightArm;
    if (!left || !right) return 0;
    this.root.getWorldQuaternion(this.avatarQuatInv).invert();
    _a.setFromMatrixPosition(left.matrixWorld);
    _b.setFromMatrixPosition(right.matrixWorld);
    _a.sub(_b).applyQuaternion(this.avatarQuatInv);
    return Math.atan2(-_a.z, _a.x);
  }

  update(input: AvatarFrameInput): void {
    const { dt, t } = input;
    if (this.mixer) {
      this.mixer.update(dt);
    } else {
      // An animation writes every bone afresh each frame. A model without one would keep
      // whatever the last frame left behind (an arm stuck in the air after a wave), so start
      // each frame from the rest pose instead.
      this.restPose.forEach(({ bone: target, rest }) => target.quaternion.copy(rest));
    }
    // Parents first (stage placement), then the whole skeleton, before reading any bone.
    this.root.updateWorldMatrix(true, true);

    sampleGesture(input.gesture, t, input.energy, this.sampled);
    const follow = this.seeded ? damp(12, dt) : 1;
    // Gestures are described relative to the chest, so they stay correct when the idle
    // animation (or anything else) turns the body.
    const bodyYawNow = this.bodyYaw();

    SIDES.forEach((side) => {
      const rest = this.armRest[side];
      const keys = ARM_BONE_KEYS[side];
      const upper = this.bones[keys.upper];
      const fore = this.bones[keys.fore];
      if (!rest || !upper || !fore) return;

      const wanted = this.sampled.weight[side];
      this.weights[side] = MathUtils.lerp(this.weights[side], wanted, damp(wanted > this.weights[side] ? 7 : 4.5, dt));

      const smooth = this.smoothed[side];
      if (wanted > 0) {
        if (this.weights[side] < 0.02 || !this.seeded) {
          copyTarget(this.sampled.arm[side], smooth);
        } else {
          smooth.upper.lerp(this.sampled.arm[side].upper, follow).normalize();
          smooth.fore.lerp(this.sampled.arm[side].fore, follow).normalize();
          smooth.twist = MathUtils.lerp(smooth.twist ?? 0, this.sampled.arm[side].twist ?? 0, follow);
        }
      }
      if (this.weights[side] > 0.002) {
        this.aimed.upper.copy(smooth.upper).applyAxisAngle(UP, bodyYawNow);
        this.aimed.fore.copy(smooth.fore).applyAxisAngle(UP, bodyYawNow);
        this.aimed.twist = smooth.twist ?? 0;
        solveArm(this.root, upper, fore, rest, this.aimed, Math.min(1, this.weights[side]));
      }
    });
    this.seeded = true;

    // Head: look toward the visitor's pointer, plus the gesture's own head offset.
    this.speakLevel = MathUtils.lerp(this.speakLevel, input.speaking ? 1 : 0, damp(8, dt));
    const nod = Math.sin(t * 7.3) * 0.022 * this.speakLevel;
    // Goal is given relative to the camera. Work out how far the head must turn away from the
    // chest (stage turn and the body's own turn removed), and keep that within a natural range.
    const yawGoal = MathUtils.clamp(
      wrapAngle(input.lookYaw + this.sampled.head.yaw - input.stageYaw - bodyYawNow),
      -MAX_YAW,
      MAX_YAW,
    );
    const pitchGoal = MathUtils.clamp(
      BASE_PITCH + input.lookPitch + this.sampled.head.pitch + nod,
      -MAX_PITCH,
      MAX_PITCH,
    );
    this.look.yaw = this.seededLook ? MathUtils.lerp(this.look.yaw, yawGoal, damp(5, dt)) : yawGoal;
    this.look.pitch = this.seededLook ? MathUtils.lerp(this.look.pitch, pitchGoal, damp(5, dt)) : pitchGoal;
    this.seededLook = true;

    // Where the animation left the head this frame, then the correction toward the goal.
    let yawNow = 0;
    let pitchNow = 0;
    if (this.bones.head && this.headRestInv) {
      this.root.getWorldQuaternion(this.avatarQuatInv).invert();
      _q.copy(this.avatarQuatInv).multiply(this.bones.head.getWorldQuaternion(new Quaternion())).multiply(this.headRestInv);
      _fwd.copy(FORWARD).applyQuaternion(_q);
      yawNow = Math.atan2(_fwd.x, _fwd.z);
      pitchNow = Math.asin(MathUtils.clamp(-_fwd.y, -1, 1));
    }
    const dYaw = wrapAngle(bodyYawNow + this.look.yaw - yawNow) * HEAD_FOLLOW;
    const dPitch = (this.look.pitch - pitchNow) * HEAD_FOLLOW;
    if (this.bones.neck) addYawPitch(this.root, this.bones.neck, dYaw * 0.4, dPitch * 0.4);
    if (this.bones.head) addYawPitch(this.root, this.bones.head, dYaw * 0.6, dPitch * 0.6);

    if (this.morphs.length > 0) {
      this.energyLevel = MathUtils.lerp(this.energyLevel, input.energy, damp(3, dt));
      const cycle = t % 3.8;
      const blink = cycle > 3.64 ? Math.sin(((cycle - 3.64) / 0.16) * Math.PI) : 0;
      const mouth = this.speakLevel * (0.2 + Math.abs(Math.sin(t * 13)) * 0.45);
      // A resting smile that breathes a little and widens while greeting.
      const smile = MathUtils.clamp(this.expression.smile + 0.3 * this.energyLevel + Math.sin(t * 0.7) * 0.04, 0, 1);
      const brow = MathUtils.clamp(this.expression.brow + 0.2 * this.energyLevel, 0, 1);
      const goals = { blink, mouth, smile, brow };
      this.morphs.forEach(({ mesh, index, kind }) => {
        const influences = mesh.morphTargetInfluences;
        if (!influences) return;
        const rate = kind === 'blink' ? 0.5 : kind === 'mouth' ? 0.35 : damp(4, dt);
        influences[index] = MathUtils.lerp(influences[index] ?? 0, goals[kind], rate);
      });
    }
  }

  /** World-space midpoint between the two hands (for props held in front of the body). */
  handsMidpoint(out: Vector3): Vector3 | null {
    const left = this.bones.leftHand;
    const right = this.bones.rightHand;
    if (!left || !right) return null;
    const a = new Vector3().setFromMatrixPosition(left.matrixWorld);
    return out.setFromMatrixPosition(right.matrixWorld).add(a).multiplyScalar(0.5);
  }

  dispose(): void {
    this.mixer?.stopAllAction();
    this.mixer?.uncacheRoot(this.root);
  }
}
