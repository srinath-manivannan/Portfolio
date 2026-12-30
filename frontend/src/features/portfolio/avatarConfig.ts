import type { AvatarPoseId } from '@/features/portfolio/AvatarStageProps';

export interface PoseConfig {
  id: AvatarPoseId;
  label: string;
  thumb: string;
  fullBody: string;
  badge: string;
  message: string;
  speechText: string;
}

/**
 * The rigged 3D character (exported from Avaturn) and the still pictures shown
 * before it loads. Set `glbUrl` to null to use the 2D pictures only.
 */
export const AVATAR_ASSET: {
  glbUrl: string | null;
  poster: string;
  thumb: string;
  hairTint: string | null;
  expression: { smile: number; brow: number };
} = {
  glbUrl: '/avatars/srinath-avatar.glb',
  // The export came with brown hair; this multiplies it down to black. Null keeps the exported colour.
  hairTint: '#55819c',
  // Resting face, 0..1: a gentle closed-mouth smile and slightly lifted brows.
  expression: { smile: 0.75, brow: 0.6 },
  poster: '/avatars/srinath-3d-poster.webp',
  thumb: '/avatars/srinath-3d-thumb.webp',
};

// True on every device: a drag only turns him where there is a mouse (the status line says so there).
export const ARRIVAL_GREETING =
  "Hi! Vanakkam, I'm Srinath — welcome! Pick a pose below, or try the live demos.";

export const ARRIVAL_SPEECH =
  'Hi! Vanakkam, I am Srinath Manivannan. Welcome to my interactive AI portfolio!';

export const POSES: PoseConfig[] = [
  {
    id: 'wave',
    label: 'Wave Hi',
    thumb: '/avatars/srinath-wave.webp',
    fullBody: '/avatars/srinath-full-wave.webp',
    badge: 'Live Greeting',
    message: ARRIVAL_GREETING,
    speechText: ARRIVAL_SPEECH,
  },
  {
    id: 'laptop',
    label: 'Coding',
    thumb: '/avatars/srinath-laptop.webp',
    fullBody: '/avatars/srinath-full-laptop.webp',
    badge: 'Building AI',
    message: 'Shipping ~420 ms Tamil/Tanglish search & <300 ms barge-in voice agents.',
    speechText: 'Right now in coding mode, shipping sub-500 millisecond multilingual AI search and real-time voice agents.',
  },
  {
    id: 'architect',
    label: 'Architect',
    thumb: '/avatars/srinath-architect.webp',
    fullBody: '/avatars/srinath-full-architect.webp',
    badge: 'Systems Mode',
    message: 'Designing Uddlo TMS, RAG failover and hardened FastAPI backends.',
    speechText: 'In architect mode: designing Uddlo trucking TMS, RAG failover pipelines, and hardened FastAPI services.',
  },
  {
    id: 'walk',
    label: 'Walk',
    thumb: '/avatars/srinath-wave.webp',
    fullBody: '/avatars/srinath-full-walk.webp',
    badge: 'At ease',
    message: 'End-to-end systems — from React UI to FastAPI and AWS.',
    speechText: 'Always moving forward — building full-stack MERN, Python, and production AI systems.',
  },
];

export const ORBIT_BADGES = [
  { label: 'Search · ~420ms', route: '/labs/search', sx: { top: 24, left: -12 } },
  { label: 'Voice · <300ms', route: '/labs/voice', sx: { top: 24, right: -12 } },
  { label: 'Uddlo TMS', route: '/systems', sx: { top: 195, left: -24 } },
  { label: '95% Classifier', route: '/labs/extract', sx: { top: 195, right: -24 } },
  { label: 'RAG · Failover', route: '/labs/rag', sx: { top: 365, left: -4 } },
  { label: '3D Warehouse', route: '/labs/warehouse', sx: { top: 365, right: -4 } },
];

export function pickPreferredVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  return (
    voices.find((v) => /en-IN/i.test(v.lang)) ??
    voices.find((v) => /Google UK English Male|Google US English/i.test(v.name)) ??
    voices.find((v) => /^en/i.test(v.lang)) ??
    null
  );
}

/**
 * Height of the whole character column on a wide screen (status line, picture, speech bubble
 * and pose buttons). The home page gives the hero row this height up front, so the text
 * beside it sits at its final place even while the column is still arriving.
 * A browser test compares it with the real column (tests/e2e/visual-stability.spec.ts).
 */
export const HERO_STAGE_HEIGHT_WIDE = 788;
