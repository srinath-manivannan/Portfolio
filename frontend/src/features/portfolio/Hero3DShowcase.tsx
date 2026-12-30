import { lazy, Suspense, useEffect, useState, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Chip, Paper, Stack, Typography, useTheme } from '@mui/material';
import { Brain, Hand, Laptop, Volume2 } from 'lucide-react';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import styles from '@/features/portfolio/Hero3DShowcase.module.css';

const HeroOrbitalCanvas = lazy(() => import('@/features/portfolio/HeroOrbitalCanvas'));

type AvatarPose = 'wave' | 'laptop' | 'architect';

interface PoseConfig {
  id: AvatarPose;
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
    badge: '👋 Live Greeting',
    message: 'Vanakkam! I’m Srinath — test my live AI Search, Voice, RAG & 3D labs below.',
    speechText: 'Vanakkam! I am Srinath Manivannan, a Full-Stack AI Engineer. Welcome to my interactive portfolio.',
  },
  {
    id: 'laptop',
    label: 'Coding',
    image: '/avatars/srinath-laptop.webp',
    badge: '⚡ Building AI',
    message: 'Shipping ~420 ms Tamil/Tanglish search & <300 ms barge-in voice agents.',
    speechText: 'Right now in coding mode, shipping sub-500 millisecond multilingual AI search and real-time voice agents.',
  },
  {
    id: 'architect',
    label: 'Architect',
    image: '/avatars/srinath-architect.webp',
    badge: '🧠 Systems Mode',
    message: 'Architecting Uddlo TMS, Pinecone RAG failover & 217-rule zero-trust backends.',
    speechText: 'In architect mode: designing Uddlo trucking TMS, RAG failover pipelines, and hardened FastAPI services.',
  },
];

const ORBIT_BADGES = [
  { label: 'Search · ~420ms', route: '/labs/search', sx: { top: 24, left: 4 } },
  { label: 'Voice · <300ms', route: '/labs/voice', sx: { top: 24, right: 4 } },
  { label: 'Uddlo TMS', route: '/systems', sx: { top: 175, left: -12 } },
  { label: '95% Classifier', route: '/labs/extract', sx: { top: 175, right: -12 } },
  { label: 'RAG · Failover', route: '/labs/rag', sx: { top: 320, left: 8 } },
  { label: '3D Warehouse', route: '/labs/warehouse', sx: { top: 320, right: 8 } },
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

  const [activePose, setActivePose] = useState<AvatarPose>('wave');
  const [autoCycle, setAutoCycle] = useState(true);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    setWebglReady(supportsWebGL());
  }, []);

  useEffect(() => {
    if (!autoCycle) return;
    const timer = window.setInterval(() => {
      setActivePose((prev) => (prev === 'wave' ? 'laptop' : prev === 'laptop' ? 'architect' : 'wave'));
    }, 6500);
    return () => window.clearInterval(timer);
  }, [autoCycle]);

  const current = POSES.find((p) => p.id === activePose) ?? POSES[0];

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -py * 10, ry: px * 12 });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  const handleSelectPose = (pose: AvatarPose) => {
    setAutoCycle(false);
    setActivePose(pose);
  };

  const handleVoiceGreet = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(current.speechText);
      utter.lang = 'en-IN';
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    } else {
      navigate('/labs/voice');
    }
  };

  return (
    <Box className={styles.stage} onMouseMove={handleMouseMove} onMouseLeave={handleMouseLeave}>
      {webglReady && (
        <Box className={styles.canvasBackdrop} aria-hidden="true">
          <ErrorBoundary fallbackTitle="3D backdrop paused">
            <Suspense fallback={null}>
              <HeroOrbitalCanvas />
            </Suspense>
          </ErrorBoundary>
        </Box>
      )}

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
            zIndex: 4,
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

      <Box
        className={styles.avatarCard}
        sx={{
          background: isDark
            ? 'radial-gradient(circle at 50% 35%, rgba(16,185,129,0.2) 0%, rgba(7,9,13,0.96) 68%)'
            : 'radial-gradient(circle at 50% 35%, rgba(16,185,129,0.16) 0%, #0B1120 75%)',
          border: '1px solid',
          borderColor: isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(15, 23, 42, 0.16)',
          boxShadow: isDark
            ? '0 24px 80px rgba(16, 185, 129, 0.18), 0 0 0 1px rgba(255,255,255,0.05) inset'
            : '0 24px 60px rgba(15, 23, 42, 0.2)',
          transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        <img
          src={current.image}
          alt={`3D avatar of Srinath Manivannan — ${current.label} pose`}
          className={styles.avatarImg}
        />
        <Chip
          size="small"
          label={current.badge}
          sx={{
            position: 'absolute',
            top: 14,
            left: 14,
            bgcolor: 'rgba(7, 9, 13, 0.78)',
            color: '#F4F6FA',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(255,255,255,0.14)',
            fontSize: '0.72rem',
          }}
        />
      </Box>

      <Paper
        className={styles.speechBubble}
        sx={{
          px: 2.2,
          py: 1.4,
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
        spacing={1}
        mt={1.5}
        flexWrap="wrap"
        justifyContent="center"
        useFlexGap
        sx={{ position: 'relative', zIndex: 3 }}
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
          color="secondary"
          startIcon={<Volume2 size={14} />}
          onClick={handleVoiceGreet}
          aria-label="Play voice greeting"
        >
          Hear Me
        </Button>
      </Stack>
    </Box>
  );
}
