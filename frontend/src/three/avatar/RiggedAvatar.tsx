import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { MathUtils, Mesh, Vector3, type Group } from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { AvatarRig } from '@/three/avatar/AvatarRig';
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
  onReady?: (info: { hasFaceShapes: boolean }) => void;
}

const _mid = new Vector3();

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
    const built = new AvatarRig(cloned, gltf.animations, { hairTint });
    return { scene: cloned, rig: built, scale: targetHeight / built.height };
  }, [gltf.animations, gltf.scene, hairTint, targetHeight]);

  const groupRef = useRef<Group>(null);
  const laptopRef = useRef<Group>(null);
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
      const yawGoal = spinRef.current - rig.idleYaw + lookRef.current.x * 0.1;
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
      lookPitch: lookRef.current.y * 0.22,
      stageYaw: group?.rotation.y ?? 0,
    });

    const laptop = laptopRef.current;
    if (laptop && group) {
      const mid = rig.handsMidpoint(_mid);
      if (mid) {
        group.worldToLocal(mid);
        laptop.position.set(mid.x, mid.y - 0.085, mid.z + 0.03);
      }
    }
  });

  return (
    <group ref={groupRef}>
      <primitive object={scene} scale={scale} position={[0, floorY - rig.minY * scale, 0]} />
      {gesture === 'type' && (
        <group ref={laptopRef} rotation={[0.08, 0, 0]}>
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
  );
}
