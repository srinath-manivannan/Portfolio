import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import type { Group, Mesh } from 'three';

function OrbitalRings() {
  const outerRef = useRef<Mesh>(null);
  const innerRef = useRef<Mesh>(null);
  const dotsRef = useRef<Group>(null);

  const particles = useMemo(() => {
    const items: Array<{ pos: [number, number, number]; color: string; size: number }> = [];
    for (let i = 0; i < 24; i += 1) {
      const angle = (i / 24) * Math.PI * 2;
      const radius = 2.45 + (i % 3) * 0.42;
      const y = ((i % 5) - 2) * 0.48;
      items.push({
        pos: [Math.cos(angle) * radius, y, Math.sin(angle) * radius * 0.65],
        color: i % 2 === 0 ? '#10B981' : '#818CF8',
        size: i % 4 === 0 ? 0.065 : 0.04,
      });
    }
    return items;
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (outerRef.current) {
      outerRef.current.rotation.z += dt * 0.22;
      outerRef.current.rotation.x = Math.PI * 0.36;
    }
    if (innerRef.current) {
      innerRef.current.rotation.z -= dt * 0.34;
      innerRef.current.rotation.y += dt * 0.14;
    }
    if (dotsRef.current) {
      dotsRef.current.rotation.y += dt * 0.16;
    }
  });

  return (
    <group>
      <mesh ref={outerRef}>
        <torusGeometry args={[2.55, 0.018, 12, 96]} />
        <meshStandardMaterial color="#10B981" emissive="#10B981" emissiveIntensity={0.65} transparent opacity={0.55} />
      </mesh>
      <mesh ref={innerRef} rotation={[Math.PI * 0.2, Math.PI * 0.18, 0]}>
        <torusGeometry args={[2.15, 0.014, 12, 84]} />
        <meshStandardMaterial color="#818CF8" emissive="#6366F1" emissiveIntensity={0.6} transparent opacity={0.48} />
      </mesh>
      <Float speed={1.6} rotationIntensity={0.2} floatIntensity={0.35}>
        <group ref={dotsRef}>
          {particles.map((p, idx) => (
            <mesh key={idx} position={p.pos}>
              <octahedronGeometry args={[p.size, 0]} />
              <meshStandardMaterial color={p.color} emissive={p.color} emissiveIntensity={0.9} />
            </mesh>
          ))}
        </group>
      </Float>
    </group>
  );
}

export default function HeroOrbitalCanvas() {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 6.4], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      style={{ width: '100%', height: '100%', pointerEvents: 'none' }}
    >
      <ambientLight intensity={0.6} />
      <pointLight position={[4, 3, 5]} intensity={1.8} color="#10B981" />
      <pointLight position={[-4, -2, 3]} intensity={1.4} color="#818CF8" />
      <OrbitalRings />
    </Canvas>
  );
}
