import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, type Group, type Mesh } from 'three';
import type { WarehouseRack } from '@/features/warehouse/warehouse.types';

interface FacilityProps {
  isDark: boolean;
  showAmr: boolean;
  targetRack: WarehouseRack | null;
}

function ForkliftAMR({ targetX, showAmr }: { targetX: number; showAmr: boolean }) {
  const botRef = useRef<Group>(null);
  const beaconRef = useRef<Mesh>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (botRef.current) {
      // Smoothly glide forklift along central aisle toward target rack X
      botRef.current.position.x = MathUtils.damp(botRef.current.position.x, targetX, 2.2, dt);
      botRef.current.position.y = Math.sin(state.clock.elapsedTime * 8) * 0.004;
    }
    if (beaconRef.current) {
      const pulse = 0.5 + Math.abs(Math.sin(state.clock.elapsedTime * 5)) * 1.4;
      const mat = beaconRef.current.material;
      if ('emissiveIntensity' in mat) mat.emissiveIntensity = pulse;
    }
  });

  if (!showAmr) return null;

  return (
    <group ref={botRef} position={[4.5, 0, -0.9]}>
      {/* Chassis */}
      <mesh position={[0, 0.28, 0]} castShadow>
        <boxGeometry args={[0.92, 0.34, 0.62]} />
        <meshStandardMaterial color="#F59E0B" metalness={0.35} roughness={0.38} />
      </mesh>
      {/* Rear counterweight */}
      <mesh position={[0.42, 0.42, 0]} castShadow>
        <boxGeometry args={[0.26, 0.42, 0.6]} />
        <meshStandardMaterial color="#1E293B" metalness={0.45} roughness={0.45} />
      </mesh>
      {/* Overhead roll-cage roof */}
      <mesh position={[0.04, 0.98, 0]}>
        <boxGeometry args={[0.68, 0.045, 0.58]} />
        <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
      </mesh>
      {[
        [-0.26, -0.25],
        [-0.26, 0.25],
        [0.34, -0.25],
        [0.34, 0.25],
      ].map(([px, pz], idx) => (
        <mesh key={idx} position={[px, 0.72, pz]}>
          <boxGeometry args={[0.04, 0.52, 0.04]} />
          <meshStandardMaterial color="#334155" metalness={0.55} />
        </mesh>
      ))}
      {/* Blinking safety beacon */}
      <mesh ref={beaconRef} position={[0.16, 1.05, 0]}>
        <cylinderGeometry args={[0.055, 0.065, 0.1, 14]} />
        <meshStandardMaterial color="#F59E0B" emissive="#F59E0B" emissiveIntensity={1.3} />
      </mesh>
      {/* Mast & Forks carrying pallet */}
      <mesh position={[-0.5, 0.76, -0.18]}>
        <boxGeometry args={[0.055, 1.32, 0.055]} />
        <meshStandardMaterial color="#1E293B" metalness={0.6} />
      </mesh>
      <mesh position={[-0.5, 0.76, 0.18]}>
        <boxGeometry args={[0.055, 1.32, 0.055]} />
        <meshStandardMaterial color="#1E293B" metalness={0.6} />
      </mesh>
      <mesh position={[-0.82, 0.12, -0.16]}>
        <boxGeometry args={[0.64, 0.035, 0.08]} />
        <meshStandardMaterial color="#475569" metalness={0.75} />
      </mesh>
      <mesh position={[-0.82, 0.12, 0.16]}>
        <boxGeometry args={[0.64, 0.035, 0.08]} />
        <meshStandardMaterial color="#475569" metalness={0.75} />
      </mesh>
      {/* Pallet + Box payload */}
      <mesh position={[-0.86, 0.17, 0]} castShadow>
        <boxGeometry args={[0.56, 0.06, 0.52]} />
        <meshStandardMaterial color="#B48A5A" roughness={0.85} />
      </mesh>
      <mesh position={[-0.86, 0.38, 0]} castShadow>
        <boxGeometry args={[0.48, 0.36, 0.44]} />
        <meshStandardMaterial color="#D9AF80" roughness={0.8} />
      </mesh>
      {/* 4 Rubber Wheels */}
      {[
        [-0.3, -0.32],
        [-0.3, 0.32],
        [0.34, -0.32],
        [0.34, 0.32],
      ].map(([wx, wz], idx) => (
        <mesh key={idx} position={[wx, 0.13, wz]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.13, 0.13, 0.09, 16]} />
          <meshStandardMaterial color="#0F172A" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

export function WarehouseFacility3D({ isDark, showAmr, targetRack }: FacilityProps) {
  const floorColor = isDark ? '#0F172A' : '#E9EEF5';
  const wallColor = isDark ? '#1E293B' : '#FFFFFF';
  const columnColor = isDark ? '#334155' : '#CBD5E1';
  const aisleStrip = isDark ? '#F59E0B' : '#D97706';
  const targetX = targetRack?.x ?? 0;

  // Laser pick path segment length from East Loading Dock (x=9.2) to target rack
  const pathLen = Math.max(0.5, 9.2 - targetX);
  const pathCenterX = (9.2 + targetX) / 2;

  return (
    <group>
      {/* Concrete Floor Slab */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[22, 13.5]} />
        <meshStandardMaterial color={floorColor} roughness={0.92} />
      </mesh>
      <gridHelper
        args={[22, 22, isDark ? '#334155' : '#CBD5E1', isDark ? '#1E293B' : '#DCE4EE']}
        position={[0, -0.005, 0]}
      />

      {/* Subtle Painted Zone Pads */}
      <mesh position={[-2.4, 0.003, -3.0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[10.8, 2.5]} />
        <meshBasicMaterial color={isDark ? '#10B981' : '#059669'} transparent opacity={isDark ? 0.07 : 0.08} />
      </mesh>
      <mesh position={[-3.9, 0.003, 1.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8.4, 2.6]} />
        <meshBasicMaterial color={isDark ? '#38BDF8' : '#0284C7'} transparent opacity={isDark ? 0.07 : 0.08} />
      </mesh>
      <mesh position={[4.2, 0.003, 0.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.8, 4.8]} />
        <meshBasicMaterial color={isDark ? '#F59E0B' : '#D97706'} transparent opacity={isDark ? 0.07 : 0.08} />
      </mesh>

      {/* Painted Forklift Safety Aisle Lines */}
      <mesh position={[0, 0.005, -1.65]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[20, 0.08]} />
        <meshBasicMaterial color={aisleStrip} transparent opacity={0.75} />
      </mesh>
      <mesh position={[0, 0.005, -0.15]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[20, 0.08]} />
        <meshBasicMaterial color={aisleStrip} transparent opacity={0.75} />
      </mesh>

      {/* Glowing Emerald AMR Pick Path (Dock -> Selected/Recommended Rack) */}
      {showAmr && targetRack && (
        <mesh position={[pathCenterX, 0.009, -0.9]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[pathLen, 0.14]} />
          <meshBasicMaterial color="#10B981" transparent opacity={0.7} />
        </mesh>
      )}

      {/* Low-profile Cutaway North & West Architectural Walls + Columns */}
      <mesh position={[0, 1.9, -6.5]} receiveShadow>
        <boxGeometry args={[22, 3.8, 0.2]} />
        <meshStandardMaterial color={wallColor} roughness={0.85} />
      </mesh>
      <mesh position={[-10.9, 1.9, 0]} receiveShadow>
        <boxGeometry args={[0.2, 3.8, 13.5]} />
        <meshStandardMaterial color={wallColor} roughness={0.85} />
      </mesh>
      {[-8, -4, 0, 4, 8].map((cx) => (
        <mesh key={cx} position={[cx, 2.0, -6.35]}>
          <boxGeometry args={[0.26, 4.0, 0.26]} />
          <meshStandardMaterial color={columnColor} metalness={0.35} roughness={0.5} />
        </mesh>
      ))}
      {/* Frosted clerestory daylight windows on north wall */}
      {[-6, -2, 2, 6].map((wx) => (
        <mesh key={wx} position={[wx, 2.95, -6.38]}>
          <planeGeometry args={[2.8, 0.9]} />
          <meshBasicMaterial color={isDark ? '#38BDF8' : '#BAE6FD'} transparent opacity={isDark ? 0.22 : 0.72} />
        </mesh>
      ))}

      {/* East-Wall Loading Dock Roll-Up Bays */}
      {[-2.8, 1.6].map((dz, idx) => (
        <group key={idx} position={[10.2, 0, dz]}>
          <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.4, 2.6]} />
            <meshBasicMaterial color="#059669" transparent opacity={0.18} />
          </mesh>
          <mesh position={[0.68, 1.4, 0]}>
            <boxGeometry args={[0.12, 2.8, 2.5]} />
            <meshStandardMaterial color={isDark ? '#334155' : '#94A3B8'} metalness={0.4} roughness={0.4} />
          </mesh>
        </group>
      ))}

      {/* Animated Electric Forklift / AMR */}
      <ForkliftAMR targetX={targetX} showAmr={showAmr} />
    </group>
  );
}
