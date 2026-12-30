import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { ACESFilmicToneMapping, CanvasTexture, NeutralToneMapping, Vector3 } from 'three';
import { AvatarStudioStandee } from '@/features/portfolio/AvatarStudioStandee';
import {
  ArchitectActionProps,
  LaptopActionProps,
  TechPedestal,
  VoicePulseRings,
  WaveActionProps,
  type AvatarPoseId,
} from '@/features/portfolio/AvatarStageProps';
import { AVATAR_HEIGHT, FLOOR_Y, HEAD_TOP_Y, STAGE_GROUP_Y, stageCamera, type Point3 } from '@/features/portfolio/stageCamera';
import type { AvatarExpression } from '@/three/avatar/AvatarRig';
import { RiggedAvatar } from '@/three/avatar/RiggedAvatar';
import type { GestureId } from '@/three/avatar/gestures';
import type { TierSettings } from '@/three/quality/deviceTier';

export type { AvatarPoseId };

interface StageProps {
  pose: AvatarPoseId;
  speaking: boolean;
  arriving?: boolean;
  greetBoost?: boolean;
  isDark: boolean;
  spinNonce: number;
  glbUrl?: string | null;
  hairTint?: string | null;
  expression?: AvatarExpression;
  quality: TierSettings;
  /** Render frames only while the stage is on screen and the tab is visible. */
  active: boolean;
  /** Let a mouse drag turn the scene (off on touch screens so the page still scrolls). */
  allowOrbit: boolean;
  /** 'face' frames the head and shoulders (used to take portraits of the character). */
  framing?: 'full' | 'face';
  onAvatarReady?: (info: { hasFaceShapes: boolean }) => void;
}

const POSE_GESTURE: Record<AvatarPoseId, GestureId> = {
  wave: 'wave',
  laptop: 'type',
  architect: 'present',
  walk: 'idle',
};

/**
 * Points the camera at the view's target on every device.
 *
 * With a mouse the drag-to-turn control does this. A touch screen has no such control (a
 * drag there must scroll the page), and a camera that is only given a position looks at the
 * centre of the floor: the character's head was cut off on phones that way.
 */
function CameraAim({ target }: { target: Point3 }) {
  const camera = useThree((state) => state.camera);
  const [x, y, z] = target;
  useLayoutEffect(() => {
    camera.lookAt(x, y, z);
  }, [camera, x, y, z]);
  return null;
}

/**
 * Writes onto the canvas where the top of the character's head is in the picture
 * (`data-head-top`: 1 is the top edge, 0 the middle), read from the live camera. The browser
 * tests use it to make sure the head is in the picture on a phone, a tablet and a laptop.
 */
function FramingProbe() {
  const gl = useThree((state) => state.gl);
  const point = useMemo(() => new Vector3(), []);
  const last = useRef<number | null>(null);
  useFrame(({ camera }) => {
    const y = point.set(0, HEAD_TOP_Y, 0).project(camera).y;
    if (last.current === null || Math.abs(y - last.current) > 0.004) {
      last.current = y;
      gl.domElement.dataset.headTop = y.toFixed(3);
    }
  });
  return null;
}

/** Soft round shadow under the feet: cheap grounding that works on every device tier. */
function useBlobShadowTexture(): CanvasTexture {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
      gradient.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
      gradient.addColorStop(0.55, 'rgba(15, 23, 42, 0.18)');
      gradient.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 128, 128);
    }
    return new CanvasTexture(canvas);
  }, []);
}

export default function HeroAvatar3DStage({
  pose,
  speaking,
  arriving = false,
  greetBoost = false,
  isDark,
  spinNonce,
  glbUrl = null,
  hairTint = null,
  expression,
  quality,
  active,
  allowOrbit,
  framing = 'full',
  onAvatarReady,
}: StageProps) {
  const accent =
    pose === 'architect' ? '#818CF8' : pose === 'laptop' ? '#38BDF8' : pose === 'walk' ? '#34D399' : '#10B981';
  const isRigged = Boolean(glbUrl);
  const blobTexture = useBlobShadowTexture();
  const view = stageCamera(framing, isRigged);

  return (
    <Canvas
      shadows={quality.shadows}
      dpr={[1, quality.maxDpr]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: view.position, fov: view.fov }}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        // Neutral tone mapping keeps skin and cloth colours as they are; the filmic curve greys them.
        toneMapping: isRigged ? NeutralToneMapping : ACESFilmicToneMapping,
        toneMappingExposure: isRigged ? 1.0 : isDark ? 1.06 : 1.08,
      }}
      style={{ width: '100%', height: '100%', cursor: allowOrbit ? 'grab' : 'default', touchAction: 'pan-y' }}
      role="img"
      aria-label="3D character of Srinath Manivannan standing on a small stage"
    >
      <CameraAim target={view.target} />
      {isRigged && <FramingProbe />}

      {/* Studio lighting built in code: no image downloads. Neutral on the character, colour on the rim. */}
      <Environment resolution={quality.envResolution} frames={1}>
        <Lightformer
          form="rect"
          intensity={isDark ? 2.4 : 2.8}
          color="#FFFBF2"
          position={[0, 5, 3]}
          rotation={[Math.PI / 3, 0, 0]}
          scale={[8, 4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={isRigged ? 1.25 : 2.0}
          color={isRigged ? '#F2FFF9' : '#34D399'}
          position={[-5, 2, 1]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[6, 5, 1]}
        />
        <Lightformer
          form="rect"
          intensity={isRigged ? 1.15 : 1.8}
          color={isRigged ? '#F4F5FF' : '#818CF8'}
          position={[5, 2, -1]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[6, 5, 1]}
        />
        <Lightformer form="circle" intensity={isRigged ? 1.3 : 1.4} color={isRigged ? '#FFF6EC' : '#FFFFFF'} position={[0, 1, 6]} scale={5} />
      </Environment>

      <hemisphereLight args={['#FFFFFF', isDark ? '#0F172A' : '#E2E8F0', isRigged ? 0.75 : isDark ? 0.85 : 1.0]} />
      {/* Soft warm light from the camera side: fills the eye sockets so the face reads as awake. */}
      {isRigged && <directionalLight position={[0, 1.6, 6]} intensity={0.6} color="#FFF8F0" />}
      <directionalLight
        position={isRigged ? [2.6, 4.6, 5.2] : [3.2, 6, 5]}
        intensity={isRigged ? 1.6 : isDark ? 1.45 : 1.55}
        color={isRigged ? '#FFF9F2' : '#FFFBF5'}
        castShadow={quality.shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-2.6}
        shadow-camera-right={2.6}
        shadow-camera-top={3}
        shadow-camera-bottom={-2.4}
        shadow-camera-near={0.5}
        shadow-camera-far={18}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      {/* Coloured rim lights suit the flat pictures; on skin they look sickly, so the character gets near-white rims. */}
      <pointLight position={[-4, 3, -3]} intensity={isRigged ? 0.5 : 1.15} color={isRigged ? '#EAFFF5' : '#10B981'} />
      <pointLight position={[4, 2, -3]} intensity={isRigged ? 0.45 : 0.95} color={isRigged ? '#EEF0FF' : '#6366F1'} />

      <group position={[0, STAGE_GROUP_Y, 0]}>
        {glbUrl ? (
          <Suspense fallback={null}>
            <RiggedAvatar
              url={glbUrl}
              gesture={POSE_GESTURE[pose]}
              speaking={speaking}
              energy={greetBoost ? 1 : 0}
              // The still picture already shows him in place, so the 3D character starts there too.
              arriving={false}
              spinNonce={spinNonce}
              targetHeight={AVATAR_HEIGHT}
              floorY={FLOOR_Y}
              hairTint={hairTint}
              expression={expression}
              onReady={onAvatarReady}
            />
          </Suspense>
        ) : (
          <Suspense fallback={null}>
            <AvatarStudioStandee
              pose={pose}
              speaking={speaking}
              arriving={arriving}
              greetBoost={greetBoost}
              spinNonce={spinNonce}
              isDark={isDark}
              accent={accent}
            />
          </Suspense>
        )}

        <TechPedestal pose={pose} isDark={isDark} accent={accent} />
        {isRigged ? (
          <mesh position={[0, FLOOR_Y + 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.95, 48]} />
            <meshBasicMaterial map={blobTexture} transparent depthWrite={false} opacity={isDark ? 0.9 : 0.7} />
          </mesh>
        ) : (
          <ContactShadows
            position={[0, FLOOR_Y + 0.005, 0]}
            opacity={isDark ? 0.55 : 0.36}
            scale={4.2}
            blur={2.1}
            far={3.2}
          />
        )}
        {pose === 'wave' && <WaveActionProps accent={accent} compact={isRigged} />}
        {pose === 'laptop' && !isRigged && <LaptopActionProps />}
        {/* The floating system nodes sit at the far sides, outside the close portrait view. */}
        {pose === 'architect' && !isRigged && <ArchitectActionProps />}
        {speaking && <VoicePulseRings />}
      </group>

      {allowOrbit && (
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          enableDamping
          dampingFactor={0.07}
          target={view.target}
          minPolarAngle={Math.PI * 0.3}
          maxPolarAngle={Math.PI * 0.64}
          minAzimuthAngle={isRigged ? -Infinity : -Math.PI * 0.22}
          maxAzimuthAngle={isRigged ? Infinity : Math.PI * 0.22}
        />
      )}
    </Canvas>
  );
}
