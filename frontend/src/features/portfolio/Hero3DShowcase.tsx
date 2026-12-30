import { lazy, Suspense, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Chip, Paper, Stack, Typography, useTheme } from '@mui/material';
import { Brain, Hand, Laptop, RotateCw, Volume2 } from 'lucide-react';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import type { AvatarPoseId } from '@/features/portfolio/HeroAvatar3DStage';
import styles from '@/features/portfolio/Hero3DShowcase.module.css';

const HeroAvatar3DStage = lazy(() => import('@/features/portfolio/HeroAvatar3DStage'));

interface PoseConfig {
  id: AvatarPoseId;
  label: string;
  image: string;
  badge: string;
  message: string;
  speechText: string;
}

const POSES: PoseConfig[] = [
  {
    id: 'wave',
    label: 'Wave Hi',
    image: '/avatars/srinath-wave.webp',
    badge: 'Live Greeting',
    message: 'Vanakkam! I’m Srinath — drag me in 3D or test my live AI labs below.',
    speechText: 'Vanakkam! I am Srinath Manivannan, a Full-Stack AI Engineer. Welcome to my interactive portfolio.',
  },
  {
    id: 'laptop',
    label: 'Coding',
    image: '/avatars/srinath-laptop.webp',
    badge: 'Building AI',
    message: 'Shipping ~420 ms Tamil/Tanglish search & <300 ms barge-in voice agents.',
    speechText: 'Right now in coding mode, shipping sub-500 millisecond multilingual AI search and real-time voice agents.',
  },
  {
    id: 'architect',
    label: 'Architect',
    image: '/avatars/srinath-architect.webp',
    badge: 'Systems Mode',
    message: 'Architecting Uddlo TMS, Pinecone RAG failover & 217-rule zero-trust backends.',
    speechText: 'In architect mode: designing Uddlo trucking TMS, RAG failover pipelines, and hardened FastAPI services.',
  },
];

const ORBIT_BADGES = [
  { label: 'Search · ~420ms', route: '/labs/search', sx: { top: 24, left: -12 } },
  { label: 'Voice · <300ms', route: '/labs/voice', sx: { top: 24, right: -12 } },
  { label: 'Uddlo TMS', route: '/systems', sx: { top: 185, left: -24 } },
  { label: '95% Classifier', route: '/labs/extract', sx: { top: 185, right: -24 } },
  { label: 'RAG · Failover', route: '/labs/rag', sx: { top: 340, left: -4 } },
  { label: '3D Warehouse', route: '/labs/warehouse', sx: { top: 340, right: -4 } },
];

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export function Hero3DShowcase() {
  const theme = useTheme();
  const navigate = useNavigate();
  const isDark = theme.palette.mode === 'dark';

  const [activePose, setActivePose] = useState<AvatarPoseId>('wave');
  const [autoCycle, setAutoCycle] = useState(true);
  const [webglReady, setWebglReady] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [spinNonce, setSpinNonce] = useState(0);

  useEffect(() => {
    setWebglReady(supportsWebGL());
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!autoCycle) return;
    const timer = window.setInterval(() => {
      setActivePose((prev) => (prev === 'wave' ? 'laptop' : prev === 'laptop' ? 'architect' : 'wave'));
    }, 6800);
    return () => window.clearInterval(timer);
  }, [autoCycle]);

  const current = POSES.find((p) => p.id === activePose) ?? POSES[0];

  const handleSelectPose = (pose: AvatarPoseId) => {
    setAutoCycle(false);
    setActivePose(pose);
  };

  const handleVoiceGreet = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(current.speechText);
      utter.lang = 'en-IN';
      utter.rate = 1.02;
      utter.onstart = () => setSpeaking(true);
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utter);
    } else {
      navigate('/labs/voice');
    }
  };

  return (
    <Box className={styles.stage}>
      {ORBIT_BADGES.map((badge) => (
        <Chip
          key={badge.label}
          label={badge.label}
          size="small"
          clickable
          onClick={() => navigate(badge.route)}
          className={`${styles.orbitPill} mono`}
          sx={{
            position: 'absolute',
            zIndex: 5,
            display: { xs: 'none', xl: 'inline-flex' },
            ...badge.sx,
            fontSize: '0.7rem',
            bgcolor: isDark ? 'rgba(14, 19, 27, 0.92)' : 'rgba(255, 255, 255, 0.95)',
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: isDark ? '0 8px 24px rgba(0,0,0,0.45)' : '0 8px 20px rgba(15,23,42,0.08)',
            '&:hover': { borderColor: 'primary.main', color: 'primary.main' },
          }}
        />
      ))}

      <Box className={styles.viewport}>
        {webglReady ? (
          <ErrorBoundary fallbackTitle="3D avatar stage paused">
            <Suspense
              fallback={
                <Box className={styles.fallbackWrap}>
                  <img src={current.image} alt={current.label} className={styles.fallbackImg} />
                </Box>
              }
            >
              <HeroAvatar3DStage
                pose={activePose}
                speaking={speaking}
                isDark={isDark}
                spinNonce={spinNonce}
              />
            </Suspense>
          </ErrorBoundary>
        ) : (
          <Box className={styles.fallbackWrap}>
            <img src={current.image} alt={current.label} className={styles.fallbackImg} />
          </Box>
        )}

        {/* Floating live pose indicator + accessible avatar preview */}
        <Box
          className={styles.posePill}
          sx={{
            bgcolor: isDark ? 'rgba(7, 9, 13, 0.78)' : 'rgba(255, 255, 255, 0.92)',
            border: '1px solid',
            borderColor: isDark ? 'rgba(16,185,129,0.35)' : 'rgba(15,23,42,0.14)',
          }}
        >
          <img
            src={current.image}
            alt={`3D avatar of Srinath Manivannan — ${current.label} pose`}
            className={styles.poseThumb}
          />
          <Typography variant="caption" className="mono" fontWeight={600} color="text.primary">
            {speaking ? 'Speaking…' : `${current.badge} · Drag 3D`}
          </Typography>
        </Box>
      </Box>

      <Paper
        className={styles.speechBubble}
        sx={{
          px: 2.2,
          py: 1.3,
          borderRadius: 3,
          bgcolor: isDark ? 'rgba(14, 19, 27, 0.88)' : 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(12px)',
        }}
      >
        <Typography variant="body2" color="text.primary" fontWeight={500} lineHeight={1.45}>
          “{current.message}”
        </Typography>
      </Paper>

      <Stack
        direction="row"
        spacing={0.85}
        mt={1.5}
        flexWrap="wrap"
        justifyContent="center"
        useFlexGap
        sx={{ position: 'relative', zIndex: 4 }}
      >
        <Button
          size="small"
          variant={activePose === 'wave' ? 'contained' : 'outlined'}
          startIcon={<Hand size={14} />}
          onClick={() => handleSelectPose('wave')}
        >
          Wave Hi
        </Button>
        <Button
          size="small"
          variant={activePose === 'laptop' ? 'contained' : 'outlined'}
          startIcon={<Laptop size={14} />}
          onClick={() => handleSelectPose('laptop')}
        >
          Coding
        </Button>
        <Button
          size="small"
          variant={activePose === 'architect' ? 'contained' : 'outlined'}
          startIcon={<Brain size={14} />}
          onClick={() => handleSelectPose('architect')}
        >
          Architect
        </Button>
        <Button
          size="small"
          variant="outlined"
          startIcon={<RotateCw size={14} />}
          onClick={() => setSpinNonce((n) => n + 1)}
          aria-label="Spin 3D avatar 360 degrees"
        >
          360° Spin
        </Button>
        <Button
          size="small"
          variant="outlined"
          color="secondary"
          startIcon={<Volume2 size={14} />}
          onClick={handleVoiceGreet}
          aria-label="Play voice greeting"
        >
          {speaking ? 'Speaking' : 'Hear Me'}
        </Button>
      </Stack>
    </Box>
  );
}
