import { lazy, Suspense, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Chip, IconButton, Paper, Stack, Tooltip, Typography, useTheme } from '@mui/material';
import { Brain, Footprints, Hand, Laptop, RotateCw, Upload, Volume2, VolumeX } from 'lucide-react';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { ORBIT_BADGES, supportsWebGL } from '@/features/portfolio/avatarConfig';
import { useAvatarGreeting } from '@/features/portfolio/useAvatarGreeting';
import styles from '@/features/portfolio/Hero3DShowcase.module.css';

const HeroAvatar3DStage = lazy(() => import('@/features/portfolio/HeroAvatar3DStage'));

interface AvatarManifest {
  glbUrl?: string | null;
}

export function Hero3DShowcase() {
  const theme = useTheme();
  const navigate = useNavigate();
  const isDark = theme.palette.mode === 'dark';

  const [webglReady, setWebglReady] = useState(false);
  const [spinNonce, setSpinNonce] = useState(0);
  const [manifestGlbUrl, setManifestGlbUrl] = useState<string | null>(null);
  const [customGlbUrl, setCustomGlbUrl] = useState<string | null>(null);
  const [customGlbName, setCustomGlbName] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const customUrlRef = useRef<string | null>(null);

  const {
    activePose,
    current,
    arriving,
    greetBoost,
    speaking,
    muted,
    voiceArmed,
    typedText,
    isTyping,
    cancelArrival,
    handleSelectPose,
    handleVoiceGreet,
    handleToggleMute,
  } = useAvatarGreeting(() => navigate('/labs/voice'));

  useEffect(() => {
    setWebglReady(supportsWebGL());
    let active = true;

    fetch('/avatars/avatar-manifest.json')
      .then((res) => (res.ok ? (res.json() as Promise<AvatarManifest>) : null))
      .then((data) => {
        if (!active || !data?.glbUrl) return;
        setManifestGlbUrl(data.glbUrl);
      })
      .catch(() => {
        // Manifest optional — stay in realistic studio CG mode
      });

    return () => {
      active = false;
      if (customUrlRef.current) {
        URL.revokeObjectURL(customUrlRef.current);
        customUrlRef.current = null;
      }
    };
  }, []);

  const activeGlbUrl = customGlbUrl ?? manifestGlbUrl;

  const handleGlbUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    cancelArrival();
    if (customUrlRef.current) {
      URL.revokeObjectURL(customUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    customUrlRef.current = nextUrl;
    setCustomGlbUrl(nextUrl);
    setCustomGlbName(file.name);
    event.target.value = '';
  };

  const handleResetGlb = () => {
    if (customUrlRef.current) {
      URL.revokeObjectURL(customUrlRef.current);
      customUrlRef.current = null;
    }
    setCustomGlbUrl(null);
    setCustomGlbName(null);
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

      {/* Live pose pill positioned cleanly ABOVE canvas so it never overlaps the avatar */}
      <Stack direction="row" spacing={0.8} alignItems="center" sx={{ position: 'relative', zIndex: 4, mb: 0.5 }}>
        <Box
          className={styles.posePill}
          sx={{
            mb: 0,
            bgcolor: isDark ? 'rgba(7, 9, 13, 0.85)' : 'rgba(255, 255, 255, 0.94)',
            border: '1px solid',
            borderColor: isDark ? 'rgba(16,185,129,0.35)' : 'rgba(15,23,42,0.14)',
          }}
        >
          <img
            src={current.thumb}
            alt={`3D avatar of Srinath Manivannan — ${current.label} pose`}
            className={styles.poseThumb}
          />
          <Typography variant="caption" className="mono" fontWeight={600} color="text.primary">
            {speaking
              ? 'Speaking…'
              : arriving
                ? 'Walking in…'
                : activeGlbUrl
                  ? `Rigged 3D GLB · ${current.badge}`
                  : `${current.badge} · Drag 3D`}
          </Typography>
        </Box>
        {greetBoost && !arriving && (
          <Box
            className={styles.hiBadge}
            sx={{
              bgcolor: isDark ? 'rgba(16, 185, 129, 0.2)' : 'rgba(16, 185, 129, 0.14)',
              border: '1px solid rgba(16, 185, 129, 0.45)',
              color: isDark ? '#6EE7B7' : '#047857',
            }}
          >
            <span className={styles.waveHandIcon} aria-hidden="true">👋</span>
            <Typography variant="caption" fontWeight={700}>Hi!</Typography>
          </Box>
        )}
        {customGlbUrl && (
          <Chip
            size="small"
            label={customGlbName ? `Reset (${customGlbName.slice(0, 14)})` : 'Reset Studio CG'}
            onDelete={handleResetGlb}
            onClick={handleResetGlb}
            color="primary"
            variant="outlined"
            sx={{ fontSize: '0.68rem', bgcolor: isDark ? 'rgba(14,19,27,0.88)' : 'rgba(255,255,255,0.94)' }}
          />
        )}
      </Stack>

      <Box className={styles.viewport}>
        {webglReady ? (
          <ErrorBoundary fallbackTitle="3D avatar stage paused">
            <Suspense
              fallback={
                <Box className={styles.fallbackWrap}>
                  <img src={current.fullBody} alt={current.label} className={styles.fallbackImg} />
                </Box>
              }
            >
              <HeroAvatar3DStage
                pose={activePose}
                speaking={speaking}
                arriving={arriving}
                greetBoost={greetBoost}
                isDark={isDark}
                spinNonce={spinNonce}
                glbUrl={activeGlbUrl}
              />
            </Suspense>
          </ErrorBoundary>
        ) : (
          <Box className={styles.fallbackWrap}>
            <img src={current.fullBody} alt={current.label} className={styles.fallbackImg} />
          </Box>
        )}
      </Box>

      <Paper
        className={styles.speechBubble}
        sx={{
          px: 2.2,
          py: 1.15,
          borderRadius: 3,
          bgcolor: isDark ? 'rgba(14, 19, 27, 0.88)' : 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(12px)',
          minHeight: 82,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 0.35,
        }}
      >
        <Box sx={{ minHeight: 42, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Stack direction="row" spacing={1} alignItems="center" justifyContent="center">
            {speaking && (
              <span className={styles.voiceBars} aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
              </span>
            )}
            <Typography variant="body2" color="text.primary" fontWeight={500} lineHeight={1.45}>
              “{typedText}
              {isTyping && <span className={styles.typeCursor} aria-hidden="true">|</span>}”
            </Typography>
          </Stack>
        </Box>
        <Box sx={{ height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {voiceArmed && !muted && !speaking ? (
            <Typography
              variant="caption"
              className={styles.audioPrompt}
              sx={{ color: isDark ? '#6EE7B7' : '#059669', fontWeight: 600 }}
            >
              Tap anywhere to hear Srinath say Hi
            </Typography>
          ) : speaking ? (
            <Typography
              variant="caption"
              sx={{ color: isDark ? '#6EE7B7' : '#059669', fontWeight: 600 }}
            >
              Live voice greeting active…
            </Typography>
          ) : (
            <Typography variant="caption" color="text.secondary" sx={{ opacity: 0.72 }}>
              Drag 3D · Tap any pose
            </Typography>
          )}
        </Box>
      </Paper>

      <Paper
        sx={{
          position: 'relative',
          zIndex: 4,
          mt: 1.25,
          px: 1.1,
          py: 0.75,
          borderRadius: 4,
          bgcolor: isDark ? 'rgba(14, 19, 27, 0.85)' : 'rgba(255, 255, 255, 0.86)',
          backdropFilter: 'blur(16px)',
          maxWidth: '100%',
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".glb,.gltf"
          hidden
          onChange={handleGlbUpload}
          aria-label="Upload custom rigged 3D GLB avatar"
        />
        <Stack spacing={0.65} alignItems="center">
          <Stack direction="row" spacing={0.5} flexWrap="wrap" justifyContent="center" useFlexGap>
            <Button
              size="small"
              variant={activePose === 'wave' ? 'contained' : 'text'}
              startIcon={<Hand size={14} />}
              onClick={() => handleSelectPose('wave')}
              sx={{ borderRadius: 99, px: 1.3 }}
            >
              Wave Hi
            </Button>
            <Button
              size="small"
              variant={activePose === 'laptop' ? 'contained' : 'text'}
              startIcon={<Laptop size={14} />}
              onClick={() => handleSelectPose('laptop')}
              sx={{ borderRadius: 99, px: 1.3 }}
            >
              Coding
            </Button>
            <Button
              size="small"
              variant={activePose === 'architect' ? 'contained' : 'text'}
              startIcon={<Brain size={14} />}
              onClick={() => handleSelectPose('architect')}
              sx={{ borderRadius: 99, px: 1.3 }}
            >
              Architect
            </Button>
            <Button
              size="small"
              variant={activePose === 'walk' ? 'contained' : 'text'}
              startIcon={<Footprints size={14} />}
              onClick={() => handleSelectPose('walk')}
              sx={{ borderRadius: 99, px: 1.3 }}
            >
              Walk
            </Button>
          </Stack>
          <Stack direction="row" spacing={0.6} flexWrap="wrap" justifyContent="center" alignItems="center" useFlexGap>
            <Button
              size="small"
              variant="outlined"
              startIcon={<RotateCw size={13} />}
              onClick={() => setSpinNonce((n) => n + 1)}
              aria-label="Spin 3D avatar 360 degrees"
              sx={{ borderRadius: 99, px: 1.25, py: 0.35, fontSize: '0.76rem', borderColor: 'divider' }}
            >
              360° Spin
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="secondary"
              startIcon={<Volume2 size={13} />}
              onClick={handleVoiceGreet}
              aria-label={speaking ? 'Stop voice greeting' : 'Play voice greeting'}
              sx={{ borderRadius: 99, px: 1.25, py: 0.35, fontSize: '0.76rem' }}
            >
              {speaking ? 'Stop' : 'Hear Me'}
            </Button>
            <Tooltip title={muted ? 'Unmute greeting voice' : 'Mute greeting voice'}>
              <IconButton
                size="small"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute voice' : 'Mute voice'}
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  width: 30,
                  height: 30,
                }}
              >
                {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </IconButton>
            </Tooltip>
            <Button
              size="small"
              variant="outlined"
              startIcon={<Upload size={13} />}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Load custom rigged GLB 3D avatar"
              sx={{ borderRadius: 99, px: 1.25, py: 0.35, fontSize: '0.76rem', borderColor: 'divider' }}
            >
              Load .GLB
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </Box>
  );
}
