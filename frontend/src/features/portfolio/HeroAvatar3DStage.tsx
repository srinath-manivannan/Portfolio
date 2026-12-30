import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { ACESFilmicToneMapping } from 'three';
import { AvatarGlbPlayer } from '@/features/portfolio/AvatarGlbPlayer';
import { AvatarStudioStandee } from '@/features/portfolio/AvatarStudioStandee';
import {
  ArchitectActionProps,
  LaptopActionProps,
  TechPedestal,
  VoicePulseRings,
  WaveActionProps,
  type AvatarPoseId,
} from '@/features/portfolio/AvatarStageProps';

export type { AvatarPoseId };

interface StageProps {
  pose: AvatarPoseId;
  speaking: boolean;
  arriving?: boolean;
  greetBoost?: boolean;
  isDark: boolean;
  spinNonce: number;
  glbUrl?: string | null;
}

export default function HeroAvatar3DStage({
  pose,
  speaking,
  arriving = false,
  greetBoost = false,
  isDark,
  spinNonce,
  glbUrl = null,
}: StageProps) {
  const accent =
    pose === 'architect'
      ? '#818CF8'
      : pose === 'laptop'
        ? '#38BDF8'
        : pose === 'walk'
          ? '#34D399'
          : '#10B981';

  const isGlbActive = Boolean(glbUrl);

  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [0, 0.22, 6.35], fov: 37 }}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        toneMapping: ACESFilmicToneMapping,
        toneMappingExposure: isDark ? 1.06 : 1.08,
      }}
      style={{ width: '100%', height: '100%', cursor: 'grab' }}
      aria-label="Interactive realistic 3D avatar stage of Srinath Manivannan"
    >
      {/* Zero-network procedural CG Studio IBL reflections */}
      <Environment resolution={256} frames={1}>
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
          intensity={2.0}
          color="#34D399"
          position={[-5, 2, 1]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[6, 5, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.8}
          color="#818CF8"
          position={[5, 2, -1]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[6, 5, 1]}
        />
        <Lightformer
          form="circle"
          intensity={1.4}
          color="#FFFFFF"
          position={[0, 1, 6]}
          scale={5}
        />
      </Environment>

      {/* Studio 3-point + rim lighting */}
      <hemisphereLight args={['#FFFFFF', isDark ? '#0F172A' : '#E2E8F0', isDark ? 0.85 : 1.1]} />
      <directionalLight position={[4, 6, 5]} intensity={isDark ? 1.45 : 1.55} castShadow color="#FFFBF5" />
      <pointLight position={[-4, 3, -3]} intensity={1.15} color="#10B981" />
      <pointLight position={[4, 2, -3]} intensity={0.95} color="#6366F1" />

      <group position={[0, -0.05, 0]}>
        {glbUrl ? (
          <Suspense
            fallback={
              <AvatarStudioStandee
                pose={pose}
                speaking={speaking}
                arriving={arriving}
                greetBoost={greetBoost}
                spinNonce={spinNonce}
                isDark={isDark}
                accent={accent}
              />
            }
          >
            <AvatarGlbPlayer url={glbUrl} pose={pose} speaking={speaking} spinNonce={spinNonce} />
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
        <ContactShadows
          position={[0, -1.635, 0]}
          opacity={isDark ? 0.55 : 0.36}
          scale={4.2}
          blur={2.1}
          far={3.2}
        />
        {pose === 'wave' && <WaveActionProps accent={accent} />}
        {pose === 'laptop' && <LaptopActionProps />}
        {pose === 'architect' && <ArchitectActionProps />}
        {speaking && <VoicePulseRings />}
      </group>

      <OrbitControls
        enableZoom={false}
        enablePan={false}
        enableDamping
        dampingFactor={0.07}
        minPolarAngle={Math.PI * 0.3}
        maxPolarAngle={Math.PI * 0.64}
        minAzimuthAngle={isGlbActive ? -Infinity : -Math.PI * 0.22}
        maxAzimuthAngle={isGlbActive ? Infinity : Math.PI * 0.22}
      />
    </Canvas>
  );
}
