import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, type Group, type Mesh } from 'three';

export type AvatarPoseId = 'wave' | 'laptop' | 'architect' | 'walk';

export function TechPedestal({
  pose,
  isDark,
  accent,
}: {
  pose: AvatarPoseId;
  isDark: boolean;
  accent: string;
}) {
  const stripsRef = useRef<Group>(null);
  const rimRef = useRef<Mesh>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (rimRef.current) {
      rimRef.current.rotation.z += dt * (pose === 'walk' ? 1.2 : 0.35);
    }
    if (stripsRef.current) {
      if (pose === 'walk') {
        const shift = (state.clock.elapsedTime * 1.45) % 0.6;
        stripsRef.current.position.z = -shift;
        stripsRef.current.visible = true;
      } else {
        stripsRef.current.visible = false;
      }
    }
  });

  const stripOffsets = [-0.6, 0, 0.6];

  return (
    <group position={[0, -1.7, 0]}>
      {/* Main circular studio base disc (Apple porcelain plinth in Light Mode) */}
      <mesh receiveShadow>
        <cylinderGeometry args={[1.42, 1.56, 0.12, 64]} />
        <meshStandardMaterial
          color={isDark ? '#111827' : '#FFFFFF'}
          metalness={isDark ? 0.35 : 0.12}
          roughness={isDark ? 0.42 : 0.28}
        />
      </mesh>
      {/* Subtle silver bevel ring on Light Mode plinth */}
      {!isDark && (
        <mesh position={[0, -0.055, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.55, 0.018, 10, 72]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.35} roughness={0.35} />
        </mesh>
      )}
      {/* Glowing rim ring around pedestal edge */}
      <mesh ref={rimRef} position={[0, 0.065, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.38, 0.024, 12, 72]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={0.95}
        />
      </mesh>
      {/* Soft inner contact shadow directly beneath character */}
      <mesh position={[0, 0.063, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.92, 48]} />
        <meshBasicMaterial
          color={isDark ? '#020617' : '#64748B'}
          transparent
          opacity={isDark ? 0.55 : 0.28}
        />
      </mesh>
      {/* Treadmill energy strips visible during Walk action */}
      <group ref={stripsRef} visible={false} position={[0, 0.068, 0]}>
        {stripOffsets.map((z, idx) => (
          <mesh key={idx} position={[0, 0, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.35, 0.06]} />
            <meshBasicMaterial color={accent} transparent opacity={0.5} side={DoubleSide} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

const WAVE_SPARKS: Array<[number, number, number]> = [
  [-1.62, 1.05, -0.55],
  [1.56, 0.88, -0.55],
  [-1.52, -0.25, -0.55],
  [1.58, -0.18, -0.55],
];

interface WaveActionPropsOptions {
  accent: string;
  /**
   * The close portrait view of the rigged character shows less to the left and right. The
   * rings then stay smaller and nearer the hand, and the gems at the far sides are left out,
   * so nothing is cut off by the edge of the picture.
   */
  compact?: boolean;
}

export function WaveActionProps({ accent, compact = false }: WaveActionPropsOptions) {
  const ring1 = useRef<Mesh>(null);
  const ring2 = useRef<Mesh>(null);
  const sparkRefs = useRef<Array<Mesh | null>>([]);
  const ringStart = compact ? 0.4 : 0.55;
  const ringGrowth = compact ? 0.55 : 1.1;
  const ringCentre: [number, number, number] = compact ? [-0.86, 1.12, -0.52] : [-1.02, 1.12, -0.52];

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    if (ring1.current) {
      const p1 = (t * 0.65) % 1;
      ring1.current.scale.setScalar(ringStart + p1 * ringGrowth);
      const mat = ring1.current.material;
      if ('opacity' in mat) mat.opacity = (1 - p1) * 0.38;
    }
    if (ring2.current) {
      const p2 = (t * 0.65 + 0.5) % 1;
      ring2.current.scale.setScalar(ringStart + p2 * ringGrowth);
      const mat = ring2.current.material;
      if ('opacity' in mat) mat.opacity = (1 - p2) * 0.28;
    }
    sparkRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      mesh.position.y = WAVE_SPARKS[idx][1] + Math.sin(t * 1.7 + idx * 1.4) * 0.08;
      mesh.rotation.y += dt * 0.9;
    });
  });

  return (
    <group>
      {/* Soft sonar rings cleanly BEHIND raised waving right hand */}
      <mesh ref={ring1} position={ringCentre}>
        <ringGeometry args={[0.45, 0.5, 48]} />
        <meshBasicMaterial color={accent} transparent opacity={0.38} side={DoubleSide} depthWrite={false} />
      </mesh>
      <mesh ref={ring2} position={ringCentre}>
        <ringGeometry args={[0.45, 0.5, 48]} />
        <meshBasicMaterial color="#38BDF8" transparent opacity={0.28} side={DoubleSide} depthWrite={false} />
      </mesh>
      {/* Subtle flanking background gems strictly outside silhouette */}
      {(compact ? [] : WAVE_SPARKS).map((pos, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            sparkRefs.current[idx] = el;
          }}
          position={pos}
        >
          <octahedronGeometry args={[0.075, 0]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? accent : '#38BDF8'}
            emissive={idx % 2 === 0 ? accent : '#38BDF8'}
            emissiveIntensity={0.95}
          />
        </mesh>
      ))}
    </group>
  );
}

const LAPTOP_PANELS: Array<{ pos: [number, number, number]; rot: [number, number, number]; color: string }> = [
  { pos: [-1.74, 0.62, -0.55], rot: [0.04, 0.28, 0.02], color: '#818CF8' },
  { pos: [1.74, 0.52, -0.55], rot: [-0.04, -0.28, -0.02], color: '#10B981' },
  { pos: [-1.66, -0.42, -0.6], rot: [0.02, 0.22, -0.02], color: '#38BDF8' },
];

export function LaptopActionProps() {
  const cardRefs = useRef<Array<Group | null>>([]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    cardRefs.current.forEach((group, idx) => {
      if (!group) return;
      group.position.y = LAPTOP_PANELS[idx].pos[1] + Math.sin(t * 1.5 + idx * 1.8) * 0.06;
    });
  });

  return (
    <group>
      {LAPTOP_PANELS.map((p, idx) => (
        <group
          key={idx}
          ref={(el) => {
            cardRefs.current[idx] = el;
          }}
          position={p.pos}
          rotation={p.rot}
        >
          <mesh>
            <boxGeometry args={[0.72, 0.42, 0.03]} />
            <meshStandardMaterial
              color="#0F172A"
              emissive={p.color}
              emissiveIntensity={0.28}
              transparent
              opacity={0.86}
              metalness={0.5}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[-0.12, 0.09, 0.02]}>
            <planeGeometry args={[0.35, 0.045]} />
            <meshBasicMaterial color={p.color} />
          </mesh>
          <mesh position={[0, -0.02, 0.02]}>
            <planeGeometry args={[0.52, 0.035]} />
            <meshBasicMaterial color="#E2E8F0" transparent opacity={0.82} />
          </mesh>
          <mesh position={[-0.08, -0.11, 0.02]}>
            <planeGeometry args={[0.38, 0.035]} />
            <meshBasicMaterial color={p.color} transparent opacity={0.72} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const ARCHITECT_NODES: Array<{ pos: [number, number, number]; color: string; wireframe: boolean }> = [
  { pos: [-1.72, 1.05, -0.58], color: '#818CF8', wireframe: true },
  { pos: [-1.62, 0.22, -0.58], color: '#10B981', wireframe: false },
  { pos: [-1.74, -0.62, -0.58], color: '#38BDF8', wireframe: true },
  { pos: [1.68, 0.96, -0.58], color: '#10B981', wireframe: true },
  { pos: [1.78, 0.14, -0.58], color: '#818CF8', wireframe: false },
  { pos: [1.62, -0.66, -0.58], color: '#38BDF8', wireframe: true },
];

export function ArchitectActionProps() {
  const nodeRefs = useRef<Array<Mesh | null>>([]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    nodeRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      mesh.position.y = ARCHITECT_NODES[idx].pos[1] + Math.sin(t * 1.4 + idx * 1.15) * 0.07;
      mesh.rotation.x += dt * 0.35;
      mesh.rotation.y += dt * 0.45;
    });
  });

  return (
    <group>
      {/* Clean flanking system nodes strictly outside Srinath's silhouette — zero lines across face/body */}
      {ARCHITECT_NODES.map((n, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            nodeRefs.current[idx] = el;
          }}
          position={n.pos}
        >
          <boxGeometry args={[0.16, 0.16, 0.16]} />
          <meshStandardMaterial
            color={n.color}
            emissive={n.color}
            emissiveIntensity={0.8}
            wireframe={n.wireframe}
            transparent
            opacity={0.88}
          />
        </mesh>
      ))}
    </group>
  );
}

export function VoicePulseRings() {
  const r1 = useRef<Mesh>(null);
  const r2 = useRef<Mesh>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime * 1.8;
    if (r1.current) {
      const p1 = t % 1;
      r1.current.scale.setScalar(0.85 + p1 * 0.65);
      const mat = r1.current.material;
      if ('opacity' in mat) mat.opacity = (1 - p1) * 0.38;
    }
    if (r2.current) {
      const p2 = (t + 0.5) % 1;
      r2.current.scale.setScalar(0.85 + p2 * 0.65);
      const mat = r2.current.material;
      if ('opacity' in mat) mat.opacity = (1 - p2) * 0.28;
    }
  });
  return (
    <group position={[0, 1.02, -0.62]}>
      <mesh ref={r1}>
        <torusGeometry args={[0.88, 0.02, 10, 64]} />
        <meshBasicMaterial color="#10B981" transparent opacity={0.38} depthWrite={false} />
      </mesh>
      <mesh ref={r2}>
        <torusGeometry args={[0.88, 0.018, 10, 64]} />
        <meshBasicMaterial color="#818CF8" transparent opacity={0.28} depthWrite={false} />
      </mesh>
    </group>
  );
}
