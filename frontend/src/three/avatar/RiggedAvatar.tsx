import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { MathUtils, Mesh, Vector3, type Group } from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { AvatarRig, type AvatarExpression } from '@/three/avatar/AvatarRig';
import type { GestureId } from '@/three/avatar/gestures';
import { damp } from '@/three/avatar/poseMath';

interface RiggedAvatarProps {
  url: string;
  gesture: GestureId;
  speaking: boolean;
  /** 0..1 extra liveliness while greeting. */
  energy: number;
  /** Slide in from the back of the stage. */
  arriving: boolean;
  /** Each change adds one full turn. */
  spinNonce: number;
  /** Height of the avatar in scene units and the Y of the floor it stands on. */
  targetHeight: number;
  floorY: number;
  /** Colour multiplied into the hair texture; null keeps the exported colour. */
  hairTint?: string | null;
  /** Resting smile and brow lift (0..1), for models that have those face shapes. */
  expression?: AvatarExpression;
  onReady?: (info: { hasFaceShapes: boolean }) => void;
}

const _mid = new Vector3();
const DESK_WIDTH = 1.9;
const DESK_DEPTH = 0.86;
/** One leg near each corner of the desk top: [x, z]. */
const DESK_LEGS: [number, number][] = [
  [-DESK_WIDTH / 2 + 0.08, -DESK_DEPTH / 2 + 0.08],
  [DESK_WIDTH / 2 - 0.08, -DESK_DEPTH / 2 + 0.08],
  [-DESK_WIDTH / 2 + 0.08, DESK_DEPTH / 2 - 0.08],
  [DESK_WIDTH / 2 - 0.08, DESK_DEPTH / 2 - 0.08],
];
/** How far the body is turned away from the camera while typing (radians; negative is toward the page text). */
const TYPE_STANCE_YAW = -0.62;
/** Where the laptop sits relative to the point between the wrists, in scene units. */
const LAPTOP_BELOW_WRISTS = 0.1;
const LAPTOP_AHEAD_OF_WRISTS = 0.25;

/** A rigged GLB character driven by AvatarRig: idle animation, gestures and head look. */
export function RiggedAvatar({
  url,
  gesture,
  speaking,
  energy,
  arriving,
  spinNonce,
  targetHeight,
  floorY,
  hairTint = null,
  expression,
  onReady,
}: RiggedAvatarProps) {
  // No Draco (its decoder would come from a third-party host); Meshopt decoder is bundled.
  const gltf = useGLTF(url, false, true);
  const domElement = useThree((s) => s.gl.domElement);

  const { scene, rig, scale } = useMemo(() => {
    const cloned = cloneSkinned(gltf.scene);
    // Materials are shared with the cached GLB; clone them so a tint is applied once per instance.
    cloned.traverse((obj) => {
      if (obj instanceof Mesh) {
        obj.material = Array.isArray(obj.material) ? obj.material.map((m) => m.clone()) : obj.material.clone();
      }
    });
    const built = new AvatarRig(cloned, gltf.animations, { hairTint, expression });
    return { scene: cloned, rig: built, scale: targetHeight / built.height };
  }, [expression, gltf.animations, gltf.scene, hairTint, targetHeight]);

  const groupRef = useRef<Group>(null);
  const laptopRef = useRef<Group>(null);
  const deskRef = useRef<Group>(null);
  const propsRef = useRef<Group>(null);
  const deskSeededRef = useRef(false);
  const spinRef = useRef(0);
  const prevNonceRef = useRef(spinNonce);
  const entranceRef = useRef(arriving ? 0 : 1);
  const lookRef = useRef({ x: 0, y: 0 });
  const seededRef = useRef(false);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    onReadyRef.current?.({ hasFaceShapes: rig.hasFaceShapes });
    return () => rig.dispose();
  }, [rig]);

  useEffect(() => {
    if (spinNonce !== prevNonceRef.current) {
      prevNonceRef.current = spinNonce;
      spinRef.current += Math.PI * 2;
    }
  }, [spinNonce]);

  // Follow the pointer anywhere on the page, measured from the centre of the stage.
  useEffect(() => {
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerType === 'touch') return;
      const rect = domElement.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height * 0.3;
      lookRef.current.x = MathUtils.clamp((ev.clientX - cx) / (window.innerWidth * 0.5), -1, 1);
      lookRef.current.y = MathUtils.clamp((ev.clientY - cy) / (window.innerHeight * 0.5), -1, 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [domElement]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const group = groupRef.current;
    if (group) {
      const goal = arriving ? 0.96 : 1;
      entranceRef.current = MathUtils.lerp(entranceRef.current, goal, damp(arriving ? 2.4 : 6, dt));
      const eased = 1 - Math.pow(1 - entranceRef.current, 3);
      group.position.z = MathUtils.lerp(-1.4, 0, eased);
      group.scale.setScalar(MathUtils.lerp(0.9, 1, eased));
      // Turn the body to the front (idle clips often stand at an angle), plus spins and a slight lean to the pointer.
      // At the desk he stands turned a little to one side, so the keyboard and his hands can be seen.
      const stanceYaw = gesture === 'type' ? TYPE_STANCE_YAW : 0;
      const yawGoal = spinRef.current - rig.idleYaw + stanceYaw + lookRef.current.x * 0.1;
      group.rotation.y = seededRef.current ? MathUtils.lerp(group.rotation.y, yawGoal, damp(6, dt)) : yawGoal;
      seededRef.current = true;
    }

    rig.update({
      dt,
      t: state.clock.elapsedTime,
      gesture,
      speaking,
      energy,
      lookYaw: lookRef.current.x * 0.5,
      // Follow the pointer upward freely but only a little downward, so he never stares at the floor.
      lookPitch: MathUtils.clamp(lookRef.current.y, -1, 0.3) * 0.2,
      stageYaw: group?.rotation.y ?? 0,
    });

    // The laptop sits under the hands on a standing desk; both follow the hands smoothly.
    const laptop = laptopRef.current;
    const desk = deskRef.current;
    const propsFrame = propsRef.current;
    if (laptop && desk && propsFrame) {
      const mid = rig.handsMidpoint(_mid);
      if (mid) {
        propsFrame.worldToLocal(mid);
        const k = deskSeededRef.current ? damp(5, dt) : 1;
        deskSeededRef.current = true;
        // The wrists rest at the near edge of the laptop and the fingers reach the keys, so
        // the laptop's centre is a hand's length in front of the wrists.
        laptop.position.x = MathUtils.lerp(laptop.position.x, mid.x, k);
        laptop.position.y = MathUtils.lerp(laptop.position.y, mid.y - LAPTOP_BELOW_WRISTS, k);
        laptop.position.z = MathUtils.lerp(laptop.position.z, mid.z + LAPTOP_AHEAD_OF_WRISTS, k);
        desk.position.set(0, laptop.position.y - 0.04, laptop.position.z + 0.12);
      }
    } else {
      deskSeededRef.current = false;
    }
  });

  return (
    <group ref={groupRef}>
      <primitive object={scene} scale={scale} position={[0, floorY - rig.minY * scale, 0]} />
      {/* Props share the direction the chest faces in the idle stance. */}
      <group ref={propsRef} rotation={[0, rig.idleYaw, 0]}>
      {gesture === 'type' && (
        <group ref={deskRef}>
          {/* Standing desk: top, front edge strip and four slim legs (he is seen at an angle,
              and wide side panels would hide him). */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[DESK_WIDTH, 0.05, DESK_DEPTH]} />
            <meshStandardMaterial color="#F8FAFC" metalness={0.05} roughness={0.55} />
          </mesh>
          <mesh position={[0, 0, DESK_DEPTH / 2 + 0.001]}>
            <boxGeometry args={[DESK_WIDTH, 0.052, 0.006]} />
            <meshStandardMaterial color="#10B981" emissive="#10B981" emissiveIntensity={0.25} roughness={0.4} />
          </mesh>
          {DESK_LEGS.map(([x, z]) => (
            <mesh key={`${x}:${z}`} position={[x, -0.95, z]} castShadow>
              <boxGeometry args={[0.055, 1.85, 0.055]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.35} roughness={0.45} />
            </mesh>
          ))}
        </group>
      )}
      {gesture === 'type' && (
        <group ref={laptopRef} rotation={[0, 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.56, 0.026, 0.38]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.75} roughness={0.28} />
          </mesh>
          {/* Lid opens away from the body, so the visitor sees its back. */}
          <group position={[0, 0.013, 0.19]} rotation={[0.42, 0, 0]}>
            <mesh position={[0, 0.165, 0]} castShadow>
              <boxGeometry args={[0.56, 0.33, 0.016]} />
              <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.17, 0.009]}>
              <circleGeometry args={[0.035, 24]} />
              <meshBasicMaterial color="#10B981" />
            </mesh>
          </group>
        </group>
      )}
      </group>
    </group>
  );
}
