import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import {
  DoubleSide,
  MathUtils,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from 'three';
import type { AvatarPoseId } from '@/features/portfolio/AvatarStageProps';

interface StandeeProps {
  pose: AvatarPoseId;
  speaking: boolean;
  arriving: boolean;
  greetBoost: boolean;
  spinNonce: number;
  isDark: boolean;
  accent: string;
}

const FULL_BODY_TEXTURES: Record<AvatarPoseId, string> = {
  wave: '/avatars/srinath-full-wave.webp',
  laptop: '/avatars/srinath-full-laptop.webp',
  architect: '/avatars/srinath-full-architect.webp',
  walk: '/avatars/srinath-full-walk.webp',
};

const STANDEE_HEIGHT = 3.36;
const STANDEE_WIDTH = STANDEE_HEIGHT * 0.75; // 3:4 aspect matches 768x1024 RGBA cutouts
const FOOT_ANCHOR_Y = -1.64;

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uWaveStrength;
  uniform float uSpeaking;
  uniform float uBreath;
  uniform vec2 uSize;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Real-time wrist-pivot wave on raised right hand (uv.x 0.245-0.355, uv.y 0.72-0.87)
    // Head stays untouched (uv.x >= 0.467)
    if (uWaveStrength > 0.001) {
      float handMask = smoothstep(0.41, 0.34, uv.x) * smoothstep(0.69, 0.765, uv.y);
      vec2 pivot = vec2((0.295 - 0.5) * uSize.x, (0.745 - 0.5) * uSize.y);
      float angle = sin(uTime * 6.4) * 0.14 * uWaveStrength * handMask;
      float c = cos(angle);
      float s = sin(angle);
      vec2 rel = pos.xy - pivot;
      pos.xy = pivot + vec2(rel.x * c - rel.y * s, rel.x * s + rel.y * c);
    }

    // Natural subtle torso breathing around chest band
    float chestBand = smoothstep(0.48, 0.62, uv.y) * smoothstep(0.84, 0.68, uv.y);
    float breath = sin(uTime * 2.1) * 0.009 * uBreath * chestBand;
    pos.x *= 1.0 + breath;
    pos.y += breath * 0.35;

    // Speaking cadence micro-nod confined to upper head region
    if (uSpeaking > 0.001) {
      float headMask = smoothstep(0.78, 0.88, uv.y);
      pos.x += sin(uTime * 8.5) * 0.008 * uSpeaking * headMask;
      pos.y += abs(sin(uTime * 6.2)) * 0.007 * uSpeaking * headMask;
    }

    // Gentle forward-facing 3D studio curvature (un-mirrored UVs)
    pos.z += cos((uv.x - 0.5) * 1.45) * 0.08;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < 0.04) discard;
    gl_FragColor = vec4(tex.rgb, tex.a);
    #include <colorspace_fragment>
  }
`;

export function AvatarStudioStandee({
  pose,
  speaking,
  arriving,
  greetBoost,
  spinNonce,
  isDark,
  accent,
}: StandeeProps) {
  const loaded = useTexture([
    FULL_BODY_TEXTURES.wave,
    FULL_BODY_TEXTURES.laptop,
    FULL_BODY_TEXTURES.architect,
    FULL_BODY_TEXTURES.walk,
  ]);

  const textureMap = useMemo(() => {
    const [wave, laptop, architect, walk] = loaded;
    [wave, laptop, architect, walk].forEach((tex) => {
      tex.colorSpace = SRGBColorSpace;
      tex.anisotropy = 8;
      tex.needsUpdate = true;
    });
    return { wave, laptop, architect, walk };
  }, [loaded]);

  const shaderMaterial = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uMap: { value: textureMap.walk },
          uTime: { value: 0 },
          uWaveStrength: { value: 0 },
          uSpeaking: { value: 0 },
          uBreath: { value: 1 },
          uSize: { value: new Vector2(STANDEE_WIDTH, STANDEE_HEIGHT) },
        },
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        toneMapped: false,
        side: DoubleSide,
      }),
    [textureMap.walk],
  );

  useEffect(() => {
    return () => {
      shaderMaterial.dispose();
    };
  }, [shaderMaterial]);

  const rootRef = useRef<Group>(null);
  const auraRef = useRef<Mesh>(null);
  const scanRingRef = useRef<Mesh>(null);

  const spinRef = useRef(0);
  const scanProgressRef = useRef(1.2);
  const entranceRef = useRef(0);
  const waveStrengthRef = useRef(0);
  const speakingRef = useRef(0);
  const prevNonceRef = useRef(spinNonce);
  const prevPoseRef = useRef<AvatarPoseId>(pose);
  const prevArrivingRef = useRef(arriving);

  useEffect(() => {
    if (spinNonce !== prevNonceRef.current) {
      prevNonceRef.current = spinNonce;
      spinRef.current += Math.PI * 2;
      scanProgressRef.current = 0;
    }
  }, [spinNonce]);

  useEffect(() => {
    if (pose !== prevPoseRef.current) {
      prevPoseRef.current = pose;
      scanProgressRef.current = 0;
    }
  }, [pose]);

  useEffect(() => {
    if (prevArrivingRef.current && !arriving) {
      scanProgressRef.current = 0;
    }
    prevArrivingRef.current = arriving;
  }, [arriving]);

  const activeTexture = textureMap[pose];

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const alpha = 1 - Math.exp(-dt * 8);

    // Smooth real-time ShaderMaterial uniforms
    const targetWave = pose === 'wave' ? (greetBoost || speaking ? 1.45 : 1.0) : 0.0;
    const targetSpeak = speaking ? 1.0 : 0.0;
    waveStrengthRef.current = MathUtils.lerp(waveStrengthRef.current, targetWave, 1 - Math.exp(-dt * 9));
    speakingRef.current = MathUtils.lerp(speakingRef.current, targetSpeak, 1 - Math.exp(-dt * 9));

    shaderMaterial.uniforms.uMap.value = activeTexture;
    shaderMaterial.uniforms.uTime.value = t;
    shaderMaterial.uniforms.uWaveStrength.value = waveStrengthRef.current;
    shaderMaterial.uniforms.uSpeaking.value = speakingRef.current;

    if (rootRef.current) {
      // Real-time walk-in arrival glide onto plinth
      const targetEntrance = arriving ? 0.96 : 1.0;
      if (arriving) {
        entranceRef.current = Math.min(0.96, entranceRef.current + dt / 1.15);
      } else {
        entranceRef.current = MathUtils.lerp(entranceRef.current, targetEntrance, 1 - Math.exp(-dt * 7.5));
      }
      const eased = 1 - Math.pow(1 - entranceRef.current, 3);
      const arrivalZ = arriving ? MathUtils.lerp(-1.25, 0.0, eased) : MathUtils.lerp(rootRef.current.position.z, 0.0, alpha);
      const arrivalScale = arriving ? MathUtils.lerp(0.86, 1.0, eased) : MathUtils.lerp(rootRef.current.scale.x, 1.0, alpha);

      rootRef.current.position.z = arrivalZ;
      rootRef.current.scale.setScalar(arrivalScale);

      const targetYaw = spinRef.current + state.pointer.x * 0.16;
      const targetPitch = -state.pointer.y * 0.04;
      rootRef.current.rotation.y = MathUtils.lerp(rootRef.current.rotation.y, targetYaw, alpha);
      rootRef.current.rotation.x = MathUtils.lerp(rootRef.current.rotation.x, targetPitch, alpha);

      let targetY = FOOT_ANCHOR_Y;
      let targetRoll = 0;
      if (arriving) {
        targetY += Math.abs(Math.sin(t * 7.2)) * 0.06;
        targetRoll = Math.sin(t * 7.2) * 0.02;
      } else if (pose === 'wave') {
        targetY += Math.sin(t * 1.9) * 0.018;
        targetRoll = Math.sin(t * 1.3) * (greetBoost ? 0.018 : 0.01);
      } else if (pose === 'laptop') {
        targetY += Math.sin(t * 3.8) * 0.012;
      } else if (pose === 'architect') {
        targetY += Math.sin(t * 1.5) * 0.022;
      } else {
        targetY += Math.abs(Math.sin(t * 4.4)) * 0.048;
        targetRoll = Math.sin(t * 4.4) * 0.018;
      }

      if (speaking) {
        targetY += Math.abs(Math.sin(t * 7.5)) * 0.016;
      }

      rootRef.current.position.y = MathUtils.lerp(rootRef.current.position.y, targetY, alpha);
      rootRef.current.rotation.z = MathUtils.lerp(rootRef.current.rotation.z, targetRoll, alpha);
    }

    if (auraRef.current) {
      const mat = auraRef.current.material as MeshBasicMaterial;
      const pulse = speaking || greetBoost ? 0.28 + Math.sin(t * 8) * 0.09 : isDark ? 0.2 : 0.12;
      mat.opacity = MathUtils.lerp(mat.opacity, pulse, 0.15);
      auraRef.current.scale.setScalar(1 + (speaking || greetBoost ? Math.sin(t * 7) * 0.045 : Math.sin(t * 1.4) * 0.02));
    }

    if (scanRingRef.current) {
      if (scanProgressRef.current < 1) {
        scanProgressRef.current = Math.min(1, scanProgressRef.current + dt * 1.9);
        const p = scanProgressRef.current;
        scanRingRef.current.visible = true;
        scanRingRef.current.position.y = 0.04;
        scanRingRef.current.scale.setScalar(0.95 + p * 0.47);
        const mat = scanRingRef.current.material as MeshBasicMaterial;
        mat.opacity = (1 - p) * 0.65;
      } else {
        scanRingRef.current.visible = false;
      }
    }
  });

  return (
    <group ref={rootRef} position={[0, FOOT_ANCHOR_Y, -1.25]} scale={0.86}>
      {/* Ambient studio halo softly framing silhouette */}
      <mesh ref={auraRef} position={[0, STANDEE_HEIGHT * 0.54, -0.32]}>
        <circleGeometry args={[1.38, 64]} />
        <meshBasicMaterial color={accent} transparent opacity={isDark ? 0.2 : 0.12} depthWrite={false} />
      </mesh>

      {/* Subtle architectural vertical rim ring behind Srinath */}
      <mesh position={[0, STANDEE_HEIGHT * 0.53, -0.36]}>
        <ringGeometry args={[1.26, 1.3, 80]} />
        <meshBasicMaterial
          color={accent}
          transparent
          opacity={isDark ? 0.42 : 0.28}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Full-body un-mirrored realistic CG cutout with 60 FPS hand-wave vertex shader */}
      <mesh position={[0, STANDEE_HEIGHT * 0.5, 0]} material={shaderMaterial} castShadow={false}>
        <planeGeometry args={[STANDEE_WIDTH, STANDEE_HEIGHT, 48, 64]} />
      </mesh>

      {/* Expanding emerald ripple ring along base plinth — never crosses Srinath's body */}
      <mesh ref={scanRingRef} visible={false} position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.05, 0.022, 12, 72]} />
        <meshBasicMaterial color={accent} transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}
