import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, OrbitControls } from '@react-three/drei';
import {
  Color,
  DoubleSide,
  LinearFilter,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  type Group,
  type Mesh,
} from 'three';

export type AvatarPoseId = 'wave' | 'laptop' | 'architect';

interface StageProps {
  pose: AvatarPoseId;
  speaking: boolean;
  isDark: boolean;
  spinNonce: number;
}

const POSE_URLS: Record<AvatarPoseId, string> = {
  wave: '/avatars/srinath-wave.webp',
  laptop: '/avatars/srinath-laptop.webp',
  architect: '/avatars/srinath-architect.webp',
};

const VERTEX_SHADER = `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uDepth;
  uniform float uTransition;
  varying vec2 vUv;
  varying float vLum;

  void main() {
    vUv = uv;
    vec3 tex = texture2D(uMap, uv).rgb;
    float lum = dot(tex, vec3(0.299, 0.587, 0.114));
    vLum = lum;

    vec2 centered = uv - 0.5;
    float radial = length(centered * vec2(1.05, 0.92));
    float mask = smoothstep(0.54, 0.18, radial);

    // Sculpted cylindrical bow + luminance-driven 3D relief extrusion
    float curve = cos(centered.x * 2.15) * 0.24 - 0.1;
    float breath = sin(uTime * 1.9 + uv.y * 2.4) * 0.018;
    float ripple = sin(uv.y * 26.0 - uTime * 8.0) * 0.025 * uTransition;

    vec3 displaced = position;
    displaced.z += curve + lum * uDepth * mask + breath * mask + ripple;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uTransition;
  uniform float uSpeaking;
  uniform vec3 uAccent;
  uniform float uIsDark;
  varying vec2 vUv;
  varying float vLum;

  void main() {
    vec3 color = texture2D(uMap, vUv).rgb;
    vec2 c = vUv - vec2(0.5, 0.49);

    // Slightly wider silhouette at the bottom for shoulders & laptop
    float widthScale = mix(1.08, 1.38, smoothstep(0.05, 0.72, vUv.y));
    float dist = length(vec2(c.x * widthScale, c.y * 1.08));

    // Smooth frameless radial feather — eliminates any rectangular box border
    float edgeMask = smoothstep(0.54, 0.34, dist);

    // Suppress very dark outer vignette pixels near the boundary while keeping hair/jacket solid
    float outerBand = smoothstep(0.24, 0.47, dist);
    float darkCut = mix(1.0, smoothstep(0.012, 0.085, vLum), outerBand * 0.92);

    float bottomFade = smoothstep(0.0, 0.1, vUv.y);
    float alpha = edgeMask * darkCut * bottomFade;
    if (alpha < 0.01) discard;

    // Subtle holographic rim glow around sculpted silhouette
    float rim = smoothstep(0.26, 0.5, dist) * (1.0 - smoothstep(0.49, 0.55, dist));
    float rimBoost = 0.24 + uSpeaking * 0.22 + uTransition * 0.35;
    color += uAccent * rim * rimBoost;

    // Subtle scanline sweep during pose change or active speech
    float scan = sin(vUv.y * 120.0 - uTime * 9.0) * 0.5 + 0.5;
    float scanMix = (uTransition * 0.22 + uSpeaking * 0.07) * scan;
    color += uAccent * scanMix;

    // Slightly brighten face & midtones on light mode backdrop
    color *= mix(1.08, 1.04, uIsDark);

    gl_FragColor = vec4(color, alpha * 0.98);
    #include <colorspace_fragment>
  }
`;

function createBlankTexture(): Texture {
  const tex = new Texture();
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

function WaveActionProps({ accent }: { accent: string }) {
  const ring1 = useRef<Mesh>(null);
  const ring2 = useRef<Mesh>(null);
  const sparkGroup = useRef<Group>(null);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    if (ring1.current) {
      const p1 = (t * 0.65) % 1;
      ring1.current.scale.setScalar(0.85 + p1 * 1.45);
      const mat = ring1.current.material;
      if ('opacity' in mat) mat.opacity = (1 - p1) * 0.55;
    }
    if (ring2.current) {
      const p2 = (t * 0.65 + 0.5) % 1;
      ring2.current.scale.setScalar(0.85 + p2 * 1.45);
      const mat = ring2.current.material;
      if ('opacity' in mat) mat.opacity = (1 - p2) * 0.45;
    }
    if (sparkGroup.current) {
      sparkGroup.current.rotation.y += dt * 0.45;
      sparkGroup.current.rotation.z = Math.sin(t * 0.9) * 0.14;
    }
  });

  const sparks: Array<[number, number, number]> = [
    [1.75, 0.85, 0.4],
    [-1.7, 0.65, 0.55],
    [1.55, -0.75, 0.65],
    [-1.6, -0.6, -0.45],
    [0.95, 1.35, -0.55],
    [-0.85, 1.25, 0.6],
  ];

  return (
    <group>
      <mesh ref={ring1} position={[0.1, 0.15, -0.25]}>
        <ringGeometry args={[1.28, 1.34, 72]} />
        <meshBasicMaterial color={accent} transparent opacity={0.4} side={DoubleSide} />
      </mesh>
      <mesh ref={ring2} position={[0.1, 0.15, -0.25]}>
        <ringGeometry args={[1.28, 1.34, 72]} />
        <meshBasicMaterial color="#38BDF8" transparent opacity={0.35} side={DoubleSide} />
      </mesh>
      <group ref={sparkGroup}>
        {sparks.map((pos, idx) => (
          <mesh key={idx} position={pos}>
            <octahedronGeometry args={[0.085, 0]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? accent : '#38BDF8'}
              emissive={idx % 2 === 0 ? accent : '#38BDF8'}
              emissiveIntensity={1.1}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function LaptopActionProps() {
  const orbitRef = useRef<Group>(null);
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (orbitRef.current) {
      orbitRef.current.rotation.y += dt * 0.34;
      orbitRef.current.position.y = Math.sin(state.clock.elapsedTime * 1.6) * 0.08;
    }
  });

  const panels: Array<{ pos: [number, number, number]; rot: [number, number, number]; color: string }> = [
    { pos: [1.85, 0.35, 0.55], rot: [0.1, -0.55, 0.04], color: '#10B981' },
    { pos: [-1.85, 0.15, 0.48], rot: [-0.05, 0.55, -0.04], color: '#818CF8' },
    { pos: [0.15, -1.15, 0.92], rot: [-0.55, 0.05, 0], color: '#38BDF8' },
  ];

  return (
    <group ref={orbitRef}>
      {panels.map((p, idx) => (
        <group key={idx} position={p.pos} rotation={p.rot}>
          <mesh>
            <boxGeometry args={[0.78, 0.46, 0.03]} />
            <meshStandardMaterial
              color="#0F172A"
              emissive={p.color}
              emissiveIntensity={0.28}
              transparent
              opacity={0.78}
              metalness={0.5}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[-0.14, 0.1, 0.02]}>
            <planeGeometry args={[0.38, 0.05]} />
            <meshBasicMaterial color={p.color} />
          </mesh>
          <mesh position={[0, -0.02, 0.02]}>
            <planeGeometry args={[0.56, 0.04]} />
            <meshBasicMaterial color="#E2E8F0" transparent opacity={0.75} />
          </mesh>
          <mesh position={[-0.08, -0.12, 0.02]}>
            <planeGeometry args={[0.42, 0.04]} />
            <meshBasicMaterial color={p.color} transparent opacity={0.65} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function ArchitectActionProps() {
  const outerRing = useRef<Mesh>(null);
  const innerRing = useRef<Mesh>(null);
  const nodesRef = useRef<Group>(null);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (outerRing.current) {
      outerRing.current.rotation.z += dt * 0.28;
      outerRing.current.rotation.x = Math.PI * 0.34;
    }
    if (innerRing.current) {
      innerRing.current.rotation.z -= dt * 0.42;
      innerRing.current.rotation.y += dt * 0.22;
    }
    if (nodesRef.current) {
      nodesRef.current.rotation.y -= dt * 0.26;
    }
  });

  const nodes = useMemo(() => {
    const list: Array<{ pos: [number, number, number]; color: string }> = [];
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      list.push({
        pos: [Math.cos(a) * 1.95, Math.sin(a * 2) * 0.55, Math.sin(a) * 1.15],
        color: i % 2 === 0 ? '#818CF8' : '#10B981',
      });
    }
    return list;
  }, []);

  return (
    <group>
      <mesh ref={outerRing}>
        <torusGeometry args={[2.05, 0.022, 12, 96]} />
        <meshStandardMaterial color="#818CF8" emissive="#6366F1" emissiveIntensity={0.85} transparent opacity={0.75} />
      </mesh>
      <mesh ref={innerRing} rotation={[Math.PI * 0.18, Math.PI * 0.22, 0]}>
        <torusGeometry args={[1.68, 0.018, 12, 84]} />
        <meshStandardMaterial color="#10B981" emissive="#10B981" emissiveIntensity={0.9} transparent opacity={0.72} />
      </mesh>
      <group ref={nodesRef}>
        {nodes.map((n, idx) => (
          <mesh key={idx} position={n.pos}>
            <boxGeometry args={[0.16, 0.16, 0.16]} />
            <meshStandardMaterial
              color={n.color}
              emissive={n.color}
              emissiveIntensity={0.8}
              wireframe={idx % 2 === 0}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function VoicePulseRings() {
  const r1 = useRef<Mesh>(null);
  const r2 = useRef<Mesh>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime * 2.2;
    if (r1.current) r1.current.scale.setScalar(1 + (t % 1) * 0.65);
    if (r2.current) r2.current.scale.setScalar(1 + ((t + 0.5) % 1) * 0.65);
  });
  return (
    <group position={[0, -0.05, 0.35]}>
      <mesh ref={r1}>
        <torusGeometry args={[1.38, 0.025, 10, 72]} />
        <meshBasicMaterial color="#10B981" transparent opacity={0.65} />
      </mesh>
      <mesh ref={r2}>
        <torusGeometry args={[1.38, 0.02, 10, 72]} />
        <meshBasicMaterial color="#818CF8" transparent opacity={0.55} />
      </mesh>
    </group>
  );
}

function AvatarReliefRig({ pose, speaking, isDark, spinNonce }: StageProps) {
  const rigRef = useRef<Group>(null);
  const transitionRef = useRef(1);
  const spinVelRef = useRef(0);
  const prevSpinRef = useRef(spinNonce);
  const fallbackTex = useMemo(() => createBlankTexture(), []);
  const [textures, setTextures] = useState<Partial<Record<AvatarPoseId, Texture>>>({});

  const material = useMemo(() => {
    return new ShaderMaterial({
      uniforms: {
        uMap: { value: fallbackTex },
        uTime: { value: 0 },
        uDepth: { value: 0.42 },
        uTransition: { value: 0 },
        uSpeaking: { value: 0 },
        uAccent: { value: new Color('#10B981') },
        uIsDark: { value: isDark ? 1 : 0 },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    });
  }, [fallbackTex, isDark]);

  useEffect(() => {
    const loader = new TextureLoader();
    const loaded: Texture[] = [];
    let cancelled = false;

    (Object.keys(POSE_URLS) as AvatarPoseId[]).forEach((key) => {
      loader.load(POSE_URLS[key], (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.colorSpace = SRGBColorSpace;
        tex.minFilter = LinearFilter;
        tex.magFilter = LinearFilter;
        tex.needsUpdate = true;
        loaded.push(tex);
        setTextures((prev) => ({ ...prev, [key]: tex }));
      });
    });

    return () => {
      cancelled = true;
      loaded.forEach((t) => t.dispose());
      fallbackTex.dispose();
      material.dispose();
    };
  }, [fallbackTex, material]);

  useEffect(() => {
    const activeTex = textures[pose];
    if (activeTex) {
      material.uniforms.uMap.value = activeTex;
      transitionRef.current = 1.0;
    }
    const accentHex = pose === 'architect' ? '#818CF8' : pose === 'laptop' ? '#38BDF8' : '#10B981';
    (material.uniforms.uAccent.value as Color).set(accentHex);
  }, [pose, textures, material]);

  useEffect(() => {
    if (spinNonce !== prevSpinRef.current) {
      prevSpinRef.current = spinNonce;
      spinVelRef.current = Math.PI * 2;
    }
  }, [spinNonce]);

  useEffect(() => {
    material.uniforms.uIsDark.value = isDark ? 1 : 0;
  }, [isDark, material]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    transitionRef.current = Math.max(0, transitionRef.current - dt * 2.2);

    material.uniforms.uTime.value = t;
    material.uniforms.uTransition.value = transitionRef.current;
    material.uniforms.uSpeaking.value = speaking ? 1 : 0;

    if (!rigRef.current) return;

    // 360-degree showcase spin impulse
    let spinOffset = 0;
    if (spinVelRef.current > 0.01) {
      const step = Math.min(spinVelRef.current, dt * 7.5);
      spinVelRef.current -= step;
      spinOffset = spinVelRef.current;
    }

    if (pose === 'wave') {
      rigRef.current.position.y = Math.sin(t * 2.4) * 0.1;
      rigRef.current.rotation.z = Math.sin(t * 2.1) * 0.055;
      rigRef.current.rotation.y = Math.sin(t * 1.1) * 0.18 + spinOffset;
      rigRef.current.rotation.x = Math.cos(t * 1.5) * 0.03;
    } else if (pose === 'laptop') {
      rigRef.current.position.y = Math.sin(t * 1.6) * 0.05 + Math.sin(t * 9.5) * 0.008;
      rigRef.current.rotation.z = Math.sin(t * 0.9) * 0.025;
      rigRef.current.rotation.y = Math.sin(t * 0.75) * 0.14 + spinOffset;
      rigRef.current.rotation.x = 0.05 + Math.sin(t * 1.4) * 0.02;
    } else {
      rigRef.current.position.y = Math.sin(t * 1.2) * 0.12;
      rigRef.current.rotation.z = Math.sin(t * 0.65) * 0.03;
      rigRef.current.rotation.y = Math.sin(t * 0.6) * 0.24 + spinOffset;
      rigRef.current.rotation.x = Math.sin(t * 0.8) * 0.04;
    }
  });

  const accent = pose === 'architect' ? '#818CF8' : pose === 'laptop' ? '#38BDF8' : '#10B981';

  return (
    <group ref={rigRef}>
      {!isDark && (
        <mesh position={[0, -0.02, -0.62]}>
          <circleGeometry args={[1.65, 64]} />
          <meshBasicMaterial color="#0B1120" transparent opacity={0.92} />
        </mesh>
      )}
      <Float speed={1.5} rotationIntensity={0.08} floatIntensity={0.18}>
        <mesh material={material}>
          <planeGeometry args={[2.95, 2.95, 64, 64]} />
        </mesh>
      </Float>
      {pose === 'wave' && <WaveActionProps accent={accent} />}
      {pose === 'laptop' && <LaptopActionProps />}
      {pose === 'architect' && <ArchitectActionProps />}
      {speaking && <VoicePulseRings />}
    </group>
  );
}

export default function HeroAvatar3DStage(props: StageProps) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 5.2], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      style={{ width: '100%', height: '100%', cursor: 'grab' }}
      aria-label="Interactive 3D action avatar stage"
    >
      <ambientLight intensity={0.85} />
      <pointLight position={[4, 3, 5]} intensity={1.8} color="#10B981" />
      <pointLight position={[-4, -2, 4]} intensity={1.5} color="#818CF8" />
      <AvatarReliefRig {...props} />
      <OrbitControls
        enableZoom={false}
        enablePan={false}
        enableDamping
        dampingFactor={0.06}
        minPolarAngle={Math.PI * 0.38}
        maxPolarAngle={Math.PI * 0.62}
        minAzimuthAngle={-0.65}
        maxAzimuthAngle={0.65}
      />
    </Canvas>
  );
}
