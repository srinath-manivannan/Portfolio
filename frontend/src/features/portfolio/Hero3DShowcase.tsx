import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router';
import { Box, Button, Chip, Paper, Stack, Typography, useTheme } from '@mui/material';
import { Box as BoxIcon } from 'lucide-react';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { AVATAR_ASSET, ORBIT_BADGES } from '@/features/portfolio/avatarConfig';
import { HeroPoseControls } from '@/features/portfolio/HeroPoseControls';
import { useAvatarGreeting } from '@/features/portfolio/useAvatarGreeting';
import { useDeviceTier } from '@/three/quality/useDeviceTier';
import styles from '@/features/portfolio/Hero3DShowcase.module.css';

const HeroAvatar3DStage = lazy(() => import('@/features/portfolio/HeroAvatar3DStage'));

type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

/**
 * Hero character. A still picture paints first; the 3D scene starts only when the
 * page is idle (or when asked, on weak devices and for visitors who prefer less
 * motion) and pauses whenever it is off screen.
 */
export function Hero3DShowcase() {
  const theme = useTheme();
  const navigate = useNavigate();
  const isDark = theme.palette.mode === 'dark';
  const { settings: quality, finePointer, canStart3d, known: deviceKnown } = useDeviceTier();

  const studioValue = useMemo(
    () => (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('studio') : null),
    [],
  );
  const studioMode = studioValue !== null;

  const [stageWanted, setStageWanted] = useState(false);
  const [avatarReady, setAvatarReady] = useState(false);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [spinNonce, setSpinNonce] = useState(0);
  const [customGlbUrl, setCustomGlbUrl] = useState<string | null>(null);
  const [customGlbName, setCustomGlbName] = useState<string | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const customUrlRef = useRef<string | null>(null);

  const activeGlbUrl = customGlbUrl ?? AVATAR_ASSET.glbUrl;
  const rigged = Boolean(activeGlbUrl);
  const posterSrc = rigged ? AVATAR_ASSET.poster : '/avatars/srinath-full-wave.webp';
  // The 2D pictures are the poster themselves, so that mode is "ready" as soon as it is asked for.
  const characterShown = rigged ? avatarReady : stageWanted;

  const {
    activePose,
    current,
    arriving,
    greetBoost,
    speaking,
    muted,
    typedText,
    isTyping,
    cancelArrival,
    handleSelectPose,
    handleVoiceGreet,
    handleToggleMute,
  } = useAvatarGreeting({
    rigged,
    ready: characterShown,
    onFallbackNavigate: () => navigate('/labs/voice'),
  });

  // Start 3D after first paint, when the browser is idle.
  useEffect(() => {
    if (!quality.autoStart) return undefined;
    const win = window as IdleWindow;
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(() => setStageWanted(true), { timeout: 1800 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => setStageWanted(true), 700);
    return () => window.clearTimeout(timer);
  }, [quality.autoStart]);

  // Render frames only while the stage is on screen and the tab is in front.
  useEffect(() => {
    const node = viewportRef.current;
    const onVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    let observer: IntersectionObserver | null = null;
    if (node && typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.05 });
      observer.observe(node);
    }
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      observer?.disconnect();
    };
  }, []);

  useEffect(
    () => () => {
      if (customUrlRef.current) URL.revokeObjectURL(customUrlRef.current);
    },
    [],
  );

  const handleAvatarReady = useCallback(() => setAvatarReady(true), []);

  const handleGlbUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    cancelArrival();
    if (customUrlRef.current) URL.revokeObjectURL(customUrlRef.current);
    const nextUrl = URL.createObjectURL(file);
    customUrlRef.current = nextUrl;
    setAvatarReady(false);
    setCustomGlbUrl(nextUrl);
    setCustomGlbName(file.name);
    setStageWanted(true);
    event.target.value = '';
  };

  const handleResetGlb = () => {
    if (customUrlRef.current) {
      URL.revokeObjectURL(customUrlRef.current);
      customUrlRef.current = null;
    }
    setAvatarReady(false);
    setCustomGlbUrl(null);
    setCustomGlbName(null);
  };

  const poseLabel = rigged && activePose === 'walk' ? 'At ease' : current.badge;
  const statusText = speaking
    ? 'Speaking…'
    : !characterShown
      ? stageWanted
        ? 'Loading 3D…'
        : deviceKnown && !canStart3d
          ? 'Still picture · no 3D in this browser'
          : 'Srinath Manivannan'
      : arriving
        ? 'Arriving…'
        : finePointer
          ? `${poseLabel} · Drag to turn`
          : poseLabel;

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
            src={rigged ? AVATAR_ASSET.thumb : current.thumb}
            alt=""
            width={26}
            height={26}
            className={styles.poseThumb}
          />
          <Typography variant="caption" className="mono" fontWeight={600} color="text.primary" aria-live="polite">
            {statusText}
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
            label={customGlbName ? `Reset (${customGlbName.slice(0, 14)})` : 'Reset'}
            onDelete={handleResetGlb}
            onClick={handleResetGlb}
            color="primary"
            variant="outlined"
            sx={{ fontSize: '0.68rem', bgcolor: isDark ? 'rgba(14,19,27,0.88)' : 'rgba(255,255,255,0.94)' }}
          />
        )}
      </Stack>

      <Box ref={viewportRef} className={styles.viewport}>
        <img
          src={posterSrc}
          alt="Srinath Manivannan, shown as a 3D character"
          className={styles.poster}
          data-hidden={characterShown ? 'true' : 'false'}
          data-plain={rigged ? 'false' : 'true'}
          width={520}
          height={580}
          decoding="async"
        />
        {stageWanted && (
          <ErrorBoundary fallbackTitle="3D stage paused">
            <Suspense fallback={null}>
              <Box className={styles.canvasWrap} data-ready={characterShown ? 'true' : 'false'}>
                <HeroAvatar3DStage
                  pose={activePose}
                  speaking={speaking}
                  arriving={arriving}
                  greetBoost={greetBoost}
                  isDark={isDark}
                  spinNonce={spinNonce}
                  glbUrl={activeGlbUrl}
                  hairTint={customGlbUrl ? null : AVATAR_ASSET.hairTint}
                  expression={AVATAR_ASSET.expression}
                  quality={quality}
                  active={inView && tabVisible}
                  allowOrbit={finePointer}
                  framing={studioValue === 'face' ? 'face' : 'full'}
                  onAvatarReady={handleAvatarReady}
                />
              </Box>
            </Suspense>
          </ErrorBoundary>
        )}
        {!stageWanted && !quality.autoStart && canStart3d && (
          <Button
            variant="contained"
            size="small"
            startIcon={<BoxIcon size={15} />}
            onClick={() => setStageWanted(true)}
            className={styles.startButton}
          >
            View in 3D
          </Button>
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
          minHeight: 72,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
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
            “{characterShown ? typedText : 'Hi! Vanakkam, I’m Srinath — welcome.'}
            {isTyping && <span className={styles.typeCursor} aria-hidden="true">|</span>}”
          </Typography>
        </Stack>
      </Paper>

      {/* Always shown, so the hero has one height from the first paint on (see HeroPoseControls). */}
      <HeroPoseControls
        activePose={characterShown ? activePose : null}
        posesUnavailable={deviceKnown && !canStart3d}
        rigged={rigged}
        speaking={speaking}
        muted={muted}
        isDark={isDark}
        studioMode={studioMode}
        fileInputRef={fileInputRef}
        onSelectPose={(pose) => {
          // Before 3D runs, picking a pose is how a visitor asks for it.
          setStageWanted(true);
          handleSelectPose(pose);
        }}
        onSpin={() => {
          setStageWanted(true);
          setSpinNonce((n) => n + 1);
        }}
        onVoice={handleVoiceGreet}
        onToggleMute={handleToggleMute}
        onGlbUpload={handleGlbUpload}
      />
    </Box>
  );
}
