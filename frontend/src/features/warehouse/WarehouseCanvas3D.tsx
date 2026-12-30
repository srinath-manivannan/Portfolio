import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { Vector3 } from 'three';
import type { WarehouseRack } from '@/features/warehouse/warehouse.types';

interface Props {
  racks: WarehouseRack[];
  selectedRackId: string;
  recommendedRackId: string | null;
  heatmapMode: boolean;
  cameraPreset: 'iso' | 'aisle' | 'top';
  onSelectRack: (id: string) => void;
}

function getRackColor(
  rack: WarehouseRack,
  selectedId: string,
  recommendedId: string | null,
  heatmap: boolean,
): string {
  if (recommendedId && rack.id === recommendedId) return '#10B981';
  if (rack.id === selectedId) return '#818CF8';
  if (!heatmap) return '#475569';
  if (rack.volumeUtilizationPct >= 72) return '#F59E0B';
  if (rack.volumeUtilizationPct >= 50) return '#38BDF8';
  return '#34D399';
}

function RackMesh({
  rack,
  color,
  isSelected,
  onClick,
}: {
  rack: WarehouseRack;
  color: string;
  isSelected: boolean;
  onClick: () => void;
}) {
  const fillRatio = Math.max(0.12, rack.volumeUtilizationPct / 100);
  const shelfH = rack.height * fillRatio;

  return (
    <group position={[rack.x, 0, rack.z]} onClick={(e) => { e.stopPropagation(); onClick(); }}>
      {/* Frame base */}
      <mesh position={[0, rack.height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[rack.width, rack.height, rack.depth]} />
        <meshStandardMaterial
          color={color}
          transparent
          opacity={isSelected ? 0.34 : 0.18}
          wireframe={false}
        />
      </mesh>
      {/* Solid filled utilization block */}
      <mesh position={[0, shelfH / 2, 0]} castShadow>
        <boxGeometry args={[rack.width * 0.9, shelfH, rack.depth * 0.88]} />
        <meshStandardMaterial
          color={color}
          metalness={0.28}
          roughness={0.42}
          emissive={color}
          emissiveIntensity={isSelected ? 0.35 : 0.12}
        />
      </mesh>
      {/* Zero-network floating DOM label (avoids external TTF fetches) */}
      <Html position={[0, rack.height + 0.55, 0]} center distanceFactor={14}>
        <div
          style={{
            padding: '2px 7px',
            borderRadius: 6,
            background: isSelected ? color : 'rgba(7,9,13,0.85)',
            color: isSelected ? '#04120C' : '#F4F6FA',
            border: `1px solid ${color}`,
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: 11,
            fontWeight: 700,
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}
        >
          {rack.id}
        </div>
      </Html>
    </group>
  );
}

function CameraRig({ cameraPreset }: { cameraPreset: 'iso' | 'aisle' | 'top' }) {
  const { camera } = useThree();
  const targetRef = useRef<Vector3>(new Vector3(10, 9.5, 11));
  const animatingRef = useRef(true);

  useEffect(() => {
    const coords: [number, number, number] =
      cameraPreset === 'top'
        ? [0, 18, 0.01]
        : cameraPreset === 'aisle'
          ? [-11, 3.2, 0]
          : [10, 9.5, 11];
    targetRef.current.set(coords[0], coords[1], coords[2]);
    animatingRef.current = true;
  }, [cameraPreset]);

  useFrame((_, delta) => {
    if (!animatingRef.current) return;
    const step = 1 - Math.exp(-Math.min(delta, 0.05) * 6);
    camera.position.lerp(targetRef.current, step);
    camera.lookAt(0, 1, 0);
    if (camera.position.distanceTo(targetRef.current) < 0.06) {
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
  cameraPreset,
  onSelectRack,
}: Props) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ position: [10, 9.5, 11], fov: 44 }}
      style={{ width: '100%', height: 380, background: '#07090D', borderRadius: 12 }}
    >
      <CameraRig cameraPreset={cameraPreset} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[10, 14, 10]} intensity={1.25} castShadow />
      <pointLight position={[-8, 6, -6]} intensity={0.9} color="#10B981" />

      <gridHelper args={[20, 20, '#334155', '#1E293B']} position={[0, 0, 0]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[20, 12]} />
        <meshStandardMaterial color="#0E131B" />
      </mesh>

      {racks.map((rack) => (
        <RackMesh
          key={rack.id}
          rack={rack}
          color={getRackColor(rack, selectedRackId, recommendedRackId, heatmapMode)}
          isSelected={rack.id === selectedRackId}
          onClick={() => onSelectRack(rack.id)}
        />
      ))}

      <OrbitControls enableDamping maxPolarAngle={Math.PI / 2.05} minDistance={4} maxDistance={26} />
    </Canvas>
  );
}
