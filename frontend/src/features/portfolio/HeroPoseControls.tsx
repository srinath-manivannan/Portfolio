import type { ChangeEvent, RefObject } from 'react';
import { Button, IconButton, Paper, Stack } from '@mui/material';
import { Brain, Footprints, Hand, Laptop, RotateCw, Upload, Volume2, VolumeX } from 'lucide-react';
import type { AvatarPoseId } from '@/features/portfolio/AvatarStageProps';

interface HeroPoseControlsProps {
  /** The pose the character is in, or null while only the still picture is shown. */
  activePose: AvatarPoseId | null;
  /** True when this browser cannot draw 3D at all: the pose and turn buttons are switched off. */
  posesUnavailable: boolean;
  rigged: boolean;
  speaking: boolean;
  muted: boolean;
  isDark: boolean;
  /** Developer tools (load a local GLB) shown only with ?studio in the address. */
  studioMode: boolean;
  fileInputRef: RefObject<HTMLInputElement>;
  onSelectPose: (pose: AvatarPoseId) => void;
  onSpin: () => void;
  onVoice: () => void;
  onToggleMute: () => void;
  onGlbUpload: (event: ChangeEvent<HTMLInputElement>) => void;
}

const POSE_BUTTONS: Array<{ id: AvatarPoseId; label: string; icon: JSX.Element; riggedLabel?: string }> = [
  { id: 'wave', label: 'Wave Hi', icon: <Hand size={14} /> },
  { id: 'laptop', label: 'Coding', icon: <Laptop size={14} /> },
  { id: 'architect', label: 'Architect', icon: <Brain size={14} /> },
  { id: 'walk', label: 'Walk', riggedLabel: 'At ease', icon: <Footprints size={14} /> },
];

const NO_3D_HINT = '3D is not available in this browser';

/**
 * Pose buttons, turn, and the optional spoken greeting for the hero character.
 *
 * Always in the page, also while only the still picture is shown: the hero then keeps one
 * height from the first paint on, instead of growing (and pushing the page down) at the
 * moment 3D starts. Pressing a pose before that starts 3D in that pose.
 */
export function HeroPoseControls({
  activePose,
  posesUnavailable,
  rigged,
  speaking,
  muted,
  isDark,
  studioMode,
  fileInputRef,
  onSelectPose,
  onSpin,
  onVoice,
  onToggleMute,
  onGlbUpload,
}: HeroPoseControlsProps) {
  return (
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
        // A fixed width, as wide as the speech bubble above it. Sized by its buttons it would
        // grow, and slide sideways, while the page is still arriving.
        width: 'min(430px, 92vw)',
        maxWidth: '100%',
      }}
    >
      {studioMode && (
        <input
          ref={fileInputRef}
          type="file"
          accept=".glb,.gltf"
          hidden
          onChange={onGlbUpload}
          aria-label="Load a rigged GLB character from this computer"
        />
      )}
      <Stack spacing={0.65} alignItems="center">
        <Stack direction="row" spacing={0.5} flexWrap="wrap" justifyContent="center" useFlexGap>
          {POSE_BUTTONS.map((btn) => (
            <Button
              key={btn.id}
              size="small"
              variant={activePose === btn.id ? 'contained' : 'text'}
              startIcon={btn.icon}
              onClick={() => onSelectPose(btn.id)}
              aria-pressed={activePose === btn.id}
              disabled={posesUnavailable}
              title={posesUnavailable ? NO_3D_HINT : undefined}
              sx={{ borderRadius: 99, px: 1.3 }}
            >
              {rigged && btn.riggedLabel ? btn.riggedLabel : btn.label}
            </Button>
          ))}
        </Stack>
        <Stack direction="row" spacing={0.6} flexWrap="wrap" justifyContent="center" alignItems="center" useFlexGap>
          <Button
            size="small"
            variant="outlined"
            startIcon={<RotateCw size={13} />}
            onClick={onSpin}
            disabled={posesUnavailable}
            title={posesUnavailable ? NO_3D_HINT : undefined}
            sx={{ borderRadius: 99, px: 1.25, py: 0.35, fontSize: '0.76rem', borderColor: 'divider' }}
          >
            360° Spin
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="secondary"
            startIcon={<Volume2 size={13} />}
            onClick={onVoice}
            sx={{ borderRadius: 99, px: 1.25, py: 0.35, fontSize: '0.76rem' }}
          >
            {speaking ? 'Stop' : 'Hear Me'}
          </Button>
          {/* A plain title, not the library tooltip: that would add its positioning code to the first load. */}
          <IconButton
            size="small"
            onClick={onToggleMute}
            title={muted ? 'Unmute greeting voice' : 'Mute greeting voice'}
            aria-label={muted ? 'Unmute greeting voice' : 'Mute greeting voice'}
            sx={{ border: '1px solid', borderColor: 'divider', width: 30, height: 30 }}
          >
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </IconButton>
          {studioMode && (
            <Button
              size="small"
              variant="outlined"
              startIcon={<Upload size={13} />}
              onClick={() => fileInputRef.current?.click()}
              sx={{ borderRadius: 99, px: 1.25, py: 0.35, fontSize: '0.76rem', borderColor: 'divider' }}
            >
              Load .GLB
            </Button>
          )}
        </Stack>
      </Stack>
    </Paper>
  );
}
