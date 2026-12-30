import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import { Box3, Euler, MathUtils, Mesh, Object3D, Vector3, type Group } from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { AvatarPoseId } from '@/features/portfolio/AvatarStageProps';

interface GlbPlayerProps {
  url: string;
  pose: AvatarPoseId;
  speaking: boolean;
  spinNonce: number;
}

type RigKey =
  | 'hips'
  | 'spine'
  | 'chest'
  | 'head'
  | 'rightArm'
  | 'rightForeArm'
  | 'leftArm'
  | 'leftForeArm'
  | 'leftUpLeg'
  | 'rightUpLeg'
  | 'leftLeg'
  | 'rightLeg';

const BONE_PATTERNS: Record<RigKey, RegExp[]> = {
  hips: [/^mixamorig:?hips$/i, /^hips$/i, /^j_bip_c_hips$/i, /^pelvis$/i],
  spine: [/^mixamorig:?spine$/i, /^spine$/i, /^spine1$/i, /^j_bip_c_spine$/i],
  chest: [/^mixamorig:?spine2$/i, /^spine2$/i, /^chest$/i, /^j_bip_c_upperchest$/i],
  head: [/^mixamorig:?head$/i, /^head$/i, /^j_bip_c_head$/i],
  rightArm: [/^mixamorig:?rightarm$/i, /^rightarm$/i, /^rightupperarm$/i, /^j_bip_r_upperarm$/i],
  rightForeArm: [/^mixamorig:?rightforearm$/i, /^rightforearm$/i, /^rightlowerarm$/i, /^j_bip_r_lowerarm$/i],
  leftArm: [/^mixamorig:?leftarm$/i, /^leftarm$/i, /^leftupperarm$/i, /^j_bip_l_upperarm$/i],
  leftForeArm: [/^mixamorig:?leftforearm$/i, /^leftforearm$/i, /^leftlowerarm$/i, /^j_bip_l_lowerarm$/i],
  leftUpLeg: [/^mixamorig:?leftupleg$/i, /^leftupleg$/i, /^leftthigh$/i, /^j_bip_l_upperleg$/i],
  rightUpLeg: [/^mixamorig:?rightupleg$/i, /^rightupleg$/i, /^rightthigh$/i, /^j_bip_r_upperleg$/i],
  leftLeg: [/^mixamorig:?leftleg$/i, /^leftleg$/i, /^leftcalf$/i, /^j_bip_l_lowerleg$/i],
  rightLeg: [/^mixamorig:?rightleg$/i, /^rightleg$/i, /^rightcalf$/i, /^j_bip_r_lowerleg$/i],
};

const POSE_CLIP_KEYWORDS: Record<AvatarPoseId, RegExp> = {
  wave: /wave|greet|hello|hi|idle/i,
  laptop: /type|typing|work|laptop|sit/i,
  architect: /talk|present|explain|architect|idle/i,
  walk: /walk|stride|run/i,
};

interface MorphTargetRef {
  mesh: Mesh;
  index: number;
  kind: 'blink' | 'mouth';
}

interface RigState {
  bones: Partial<Record<RigKey, Object3D>>;
  bindRot: Partial<Record<RigKey, Euler>>;
  morphs: MorphTargetRef[];
}

function resolveRig(root: Object3D): RigState {
  const bones: Partial<Record<RigKey, Object3D>> = {};
  const bindRot: Partial<Record<RigKey, Euler>> = {};
  const morphs: MorphTargetRef[] = [];

  root.traverse((obj) => {
    const clean = obj.name.trim();
    (Object.keys(BONE_PATTERNS) as RigKey[]).forEach((key) => {
      if (bones[key]) return;
      if (BONE_PATTERNS[key].some((rx) => rx.test(clean))) {
        bones[key] = obj;
        bindRot[key] = obj.rotation.clone();
      }
    });

    if (obj instanceof Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      const dict = obj.morphTargetDictionary;
      if (dict && obj.morphTargetInfluences) {
        Object.entries(dict).forEach(([name, idx]) => {
          if (/eyeblinkleft|eyeblinkright|^blink$/i.test(name)) {
            morphs.push({ mesh: obj, index: idx, kind: 'blink' });
          } else if (/jawopen|mouthopen|viseme_aa|viseme_o/i.test(name)) {
            morphs.push({ mesh: obj, index: idx, kind: 'mouth' });
          }
        });
      }
    }
  });

  return { bones, bindRot, morphs };
}

function applyAdditive(rig: RigState, key: RigKey, dx: number, dy: number, dz: number, alpha: number) {
  const bone = rig.bones[key];
  const base = rig.bindRot[key];
  if (!bone || !base) return;
  bone.rotation.x = MathUtils.lerp(bone.rotation.x, base.x + dx, alpha);
  bone.rotation.y = MathUtils.lerp(bone.rotation.y, base.y + dy, alpha);
  bone.rotation.z = MathUtils.lerp(bone.rotation.z, base.z + dz, alpha);
}

export function AvatarGlbPlayer({ url, pose, speaking, spinNonce }: GlbPlayerProps) {
  const gltf = useGLTF(url);
  const rootRef = useRef<Group>(null);
  const spinRef = useRef(0);
  const prevNonceRef = useRef(spinNonce);

  const { clonedScene, normScale, normOffset, rig } = useMemo(() => {
    const cloned = cloneSkinned(gltf.scene);
    cloned.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(cloned);
    const size = new Vector3();
    const center = new Vector3();
    bounds.getSize(size);
    bounds.getCenter(center);

    const safeHeight = Math.max(size.y, 0.01);
    const targetHeight = 3.15;
    const scale = targetHeight / safeHeight;
    const offset = new Vector3(-center.x * scale, -1.64 - bounds.min.y * scale, -center.z * scale);
    const resolved = resolveRig(cloned);

    return { clonedScene: cloned, normScale: scale, normOffset: offset, rig: resolved };
  }, [gltf.scene]);

  const { actions } = useAnimations(gltf.animations, clonedScene);

  const activeClipName = useMemo(() => {
    const pattern = POSE_CLIP_KEYWORDS[pose];
    return gltf.animations.find((clip) => pattern.test(clip.name))?.name ?? null;
  }, [gltf.animations, pose]);

  useEffect(() => {
    Object.values(actions).forEach((action) => {
      action?.fadeOut(0.25);
    });
    if (activeClipName && actions[activeClipName]) {
      actions[activeClipName]?.reset().fadeIn(0.25).play();
    }
    return () => {
      if (activeClipName && actions[activeClipName]) {
        actions[activeClipName]?.fadeOut(0.2);
      }
    };
  }, [actions, activeClipName]);

  useEffect(() => {
    if (spinNonce !== prevNonceRef.current) {
      prevNonceRef.current = spinNonce;
      spinRef.current += Math.PI * 2;
    }
  }, [spinNonce]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const alpha = 1 - Math.exp(-dt * 8);

    if (rootRef.current) {
      const targetRot = spinRef.current + state.pointer.x * 0.14;
      rootRef.current.rotation.y = MathUtils.lerp(rootRef.current.rotation.y, targetRot, alpha);
      const bob = pose === 'walk' ? Math.abs(Math.sin(t * 5.4)) * 0.06 : Math.sin(t * 1.9) * 0.015;
      rootRef.current.position.y = normOffset.y + bob;
    }

    if (!activeClipName) {
      const breath = Math.sin(t * 2.1) * 0.025;
      applyAdditive(rig, 'spine', breath, 0, 0, alpha);
      applyAdditive(rig, 'chest', breath * 0.8, 0, 0, alpha);

      if (pose === 'wave') {
        applyAdditive(rig, 'rightArm', -0.15, 0, -1.95 + Math.sin(t * 4.5) * 0.06, alpha);
        applyAdditive(rig, 'rightForeArm', 0, 0, -0.35 + Math.sin(t * 6.8) * 0.32, alpha);
        applyAdditive(rig, 'leftArm', 0.08, 0, 0.18, alpha);
        applyAdditive(rig, 'leftForeArm', -0.15, 0, 0, alpha);
        applyAdditive(rig, 'leftUpLeg', 0, 0, 0, alpha);
        applyAdditive(rig, 'rightUpLeg', 0, 0, 0, alpha);
        applyAdditive(rig, 'leftLeg', 0, 0, 0, alpha);
        applyAdditive(rig, 'rightLeg', 0, 0, 0, alpha);
        applyAdditive(rig, 'head', Math.sin(t * 1.6) * 0.04, 0.05, 0.06, alpha);
      } else if (pose === 'laptop') {
        const tap = Math.sin(t * 11) * 0.045;
        applyAdditive(rig, 'rightArm', -0.68, 0.22, -0.22, alpha);
        applyAdditive(rig, 'rightForeArm', -0.65 + tap, 0, 0, alpha);
        applyAdditive(rig, 'leftArm', -0.68, -0.22, 0.22, alpha);
        applyAdditive(rig, 'leftForeArm', -0.65 - tap, 0, 0, alpha);
        applyAdditive(rig, 'leftUpLeg', 0, 0, 0, alpha);
        applyAdditive(rig, 'rightUpLeg', 0, 0, 0, alpha);
        applyAdditive(rig, 'leftLeg', 0, 0, 0, alpha);
        applyAdditive(rig, 'rightLeg', 0, 0, 0, alpha);
        applyAdditive(rig, 'head', 0.18, Math.sin(t * 1.3) * 0.05, 0, alpha);
      } else if (pose === 'architect') {
        applyAdditive(rig, 'rightArm', -0.55, 0.1, -0.65 + Math.sin(t * 2.2) * 0.08, alpha);
        applyAdditive(rig, 'rightForeArm', -0.45 + Math.sin(t * 2.8) * 0.1, 0, 0, alpha);
        applyAdditive(rig, 'leftArm', -0.2, -0.1, 0.36, alpha);
        applyAdditive(rig, 'leftForeArm', -0.85, 0, 0, alpha);
        applyAdditive(rig, 'leftUpLeg', 0, 0, 0, alpha);
        applyAdditive(rig, 'rightUpLeg', 0, 0, 0, alpha);
        applyAdditive(rig, 'leftLeg', 0, 0, 0, alpha);
        applyAdditive(rig, 'rightLeg', 0, 0, 0, alpha);
        applyAdditive(rig, 'head', Math.sin(t * 1.4) * 0.03, Math.sin(t * 0.9) * 0.12, 0, alpha);
      } else {
        const s = Math.sin(t * 5.4);
        applyAdditive(rig, 'leftUpLeg', s * 0.42, 0, 0, alpha);
        applyAdditive(rig, 'rightUpLeg', -s * 0.42, 0, 0, alpha);
        applyAdditive(rig, 'leftLeg', Math.max(0, -s) * 0.55, 0, 0, alpha);
        applyAdditive(rig, 'rightLeg', Math.max(0, s) * 0.55, 0, 0, alpha);
        applyAdditive(rig, 'leftArm', -s * 0.45, 0, 0.14, alpha);
        applyAdditive(rig, 'rightArm', s * 0.45, 0, -0.14, alpha);
        applyAdditive(rig, 'leftForeArm', -0.25, 0, 0, alpha);
        applyAdditive(rig, 'rightForeArm', -0.25, 0, 0, alpha);
        applyAdditive(rig, 'head', 0.04, s * 0.03, 0, alpha);
      }
    }

    const blinkWindow = t % 3.8;
    const blinkAmount = blinkWindow > 3.64 ? Math.sin(((blinkWindow - 3.64) / 0.16) * Math.PI) : 0;
    const mouthAmount = speaking ? 0.25 + Math.abs(Math.sin(t * 13)) * 0.48 : 0;

    rig.morphs.forEach(({ mesh, index, kind }) => {
      if (!mesh.morphTargetInfluences) return;
      const target = kind === 'blink' ? blinkAmount : mouthAmount;
      mesh.morphTargetInfluences[index] = MathUtils.lerp(
        mesh.morphTargetInfluences[index] ?? 0,
        target,
        kind === 'blink' ? 0.45 : 0.35,
      );
    });
  });

  return (
    <group ref={rootRef} position={[normOffset.x, normOffset.y, normOffset.z]}>
      <primitive object={clonedScene} scale={normScale} />
      {pose === 'laptop' && !activeClipName && (
        <group position={[0, 1.38, 0.55]} rotation={[0.18, 0, 0]}>
          <mesh>
            <boxGeometry args={[0.58, 0.025, 0.38]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.75} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.18, -0.18]} rotation={[-0.25, 0, 0]}>
            <boxGeometry args={[0.58, 0.36, 0.02]} />
            <meshStandardMaterial color="#0F172A" emissive="#10B981" emissiveIntensity={0.35} metalness={0.6} roughness={0.22} />
          </mesh>
        </group>
      )}
    </group>
  );
}
