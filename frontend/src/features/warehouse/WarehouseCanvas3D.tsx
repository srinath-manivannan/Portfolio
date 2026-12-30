import { useEffect, useRef } from 'react';
import { useTheme } from '@mui/material';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { ACESFilmicToneMapping, Vector3 } from 'three';
import { WarehouseFacility3D } from '@/features/warehouse/WarehouseFacility3D';
import { WarehouseRack3D } from '@/features/warehouse/WarehouseRack3D';
import type { WarehouseRack } from '@/features/warehouse/warehouse.types';
import type { TierSettings } from '@/three/quality/deviceTier';

export type WarehouseCameraPreset = 'iso' | 'aisle' | 'top' | 'tour';

interface Props {
  racks: WarehouseRack[];
  selectedRackId: string;
  recommendedRackId: string | null;
  heatmapMode: boolean;
  showAmr: boolean;
  showLabels: boolean;
  cameraPreset: WarehouseCameraPreset;
  /** How much the device can take: pixel ratio and shadows. */
  quality: TierSettings;
  /** False while the scene is off screen or the tab is in the background: no frames are drawn. */
  active: boolean;
  onSelectRack: (id: string) => void;
}

function CameraRig({ cameraPreset }: { cameraPreset: WarehouseCameraPreset }) {
  const { camera } = useThree();
  const targetRef = useRef<Vector3>(new Vector3(11.5, 9.5, 11.8));
  const animatingRef = useRef(true);

  useEffect(() => {
    const coords: [number, number, number] =
      cameraPreset === 'top'
        ? [0, 21, 0.01]
        : cameraPreset === 'aisle'
          ? [-9.2, 2.8, -0.9]
          : cameraPreset === 'tour'
            ? [8.5, 3.0, -0.9]
            : [11.5, 9.5, 11.8];
    targetRef.current.set(coords[0], coords[1], coords[2]);
    animatingRef.current = true;
  }, [cameraPreset]);

  useFrame((state, delta) => {
    if (cameraPreset === 'tour') {
      const t = state.clock.elapsedTime * 0.35;
      camera.position.set(Math.sin(t) * 8.4, 2.9 + Math.sin(t * 2) * 0.25, -0.9 + Math.cos(t) * 0.55);
      camera.lookAt(-Math.sin(t) * 3.5, 1.35, -0.9);
      return;
    }
    if (!animatingRef.current) return;
    const step = 1 - Math.exp(-Math.min(delta, 0.05) * 6);
    camera.position.lerp(targetRef.current, step);
    camera.lookAt(0, 1.0, -0.4);
    if (camera.position.distanceTo(targetRef.current) < 0.08) {
      camera.position.copy(targetRef.current);
      animatingRef.current = false;
    }
  });

  return null;
}

export default function WarehouseCanvas3D({
  racks,
  selectedRackId,
  recommendedRackId,
  heatmapMode,
  showAmr,
  showLabels,
  cameraPreset,
  quality,
  active,
  onSelectRack,
}: Props) {
  const isDark = useTheme().palette.mode === 'dark';
  const targetRack =
    racks.find((r) => r.id === (recommendedRackId ?? selectedRackId)) ?? racks[0] ?? null;

  return (
    <Canvas
      shadows={quality.shadows}
      dpr={[1, quality.maxDpr]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: [11.5, 9.5, 11.8], fov: 42 }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: ACESFilmicToneMapping,
        toneMappingExposure: isDark ? 1.05 : 1.06,
      }}
      style={{
        width: '100%',
        height: 430,
        background: isDark ? '#0B1120' : '#EBF0F6',
        borderRadius: 14,
      }}
      aria-label="Interactive 3D view of the sample warehouse. The 2D plan below it has the same racks as buttons."
    >
      <CameraRig cameraPreset={cameraPreset} />

      <Environment resolution={quality.envResolution} frames={1}>
        <Lightformer
          form="rect"
          intensity={isDark ? 1.8 : 2.2}
          color="#FFFFFF"
          position={[-4, 8, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[10, 3, 1]}
        />
        <Lightformer
          form="rect"
          intensity={isDark ? 1.8 : 2.2}
          color="#F8FAFC"
          position={[4, 8, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[10, 3, 1]}
        />
      </Environment>

      <hemisphereLight args={['#FFFFFF', isDark ? '#0F172A' : '#CBD5E1', isDark ? 0.78 : 1.08]} />
      <directionalLight position={[12, 16, 12]} intensity={isDark ? 1.3 : 1.45} castShadow />
      <pointLight position={[-9, 7, -6]} intensity={0.85} color="#10B981" />

      <WarehouseFacility3D isDark={isDark} showAmr={showAmr} targetRack={targetRack} />

      {racks.map((rack) => (
        <WarehouseRack3D
          key={rack.id}
          rack={rack}
          isSelected={rack.id === selectedRackId}
          isRecommended={Boolean(recommendedRackId && rack.id === recommendedRackId)}
          heatmapMode={heatmapMode}
          showLabels={showLabels}
          isDark={isDark}
          onClick={() => onSelectRack(rack.id)}
        />
      ))}

      <ContactShadows
        position={[0, 0.004, 0]}
        opacity={isDark ? 0.45 : 0.25}
        scale={24}
        blur={2.4}
        far={6}
      />

      <OrbitControls
        enableDamping
        maxPolarAngle={Math.PI / 2.04}
        minDistance={4}
        maxDistance={30}
        enabled={cameraPreset !== 'tour'}
      />
    </Canvas>
  );
}
