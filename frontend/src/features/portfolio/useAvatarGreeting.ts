import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { AvatarPoseId } from '@/features/portfolio/AvatarStageProps';
import { ARRIVAL_GREETING, pickPreferredVoice, POSES } from '@/features/portfolio/avatarConfig';

function clearTimer(ref: MutableRefObject<number | null>) {
  if (ref.current !== null) {
    window.clearTimeout(ref.current);
    window.clearInterval(ref.current);
    ref.current = null;
  }
}

interface CycleStep {
  pose: AvatarPoseId;
  ms: number;
}

/** Pose loop for the 2D pictures. */
const PICTURE_CYCLE: CycleStep[] = [
  { pose: 'wave', ms: 7600 },
  { pose: 'laptop', ms: 7600 },
  { pose: 'architect', ms: 7600 },
  { pose: 'walk', ms: 7600 },
];

/** Pose loop for the rigged character: short gestures with standing breaks ('walk' = at ease). */
const RIGGED_CYCLE: CycleStep[] = [
  { pose: 'wave', ms: 3600 },
  { pose: 'walk', ms: 5200 },
  { pose: 'architect', ms: 6400 },
  { pose: 'walk', ms: 4200 },
  { pose: 'laptop', ms: 6400 },
  { pose: 'walk', ms: 5200 },
];

interface GreetingOptions {
  /** True when the rigged 3D character is in use. */
  rigged: boolean;
  /** Start the arrival only once the character is actually on screen. */
  ready: boolean;
  onFallbackNavigate: () => void;
}

/**
 * Drives the hero character: arrival, greeting, the pose loop and the optional
 * spoken greeting. Voice plays only when the visitor presses the button.
 */
export function useAvatarGreeting({ rigged, ready, onFallbackNavigate }: GreetingOptions) {
  const [activePose, setActivePose] = useState<AvatarPoseId>('walk');
  const [arriving, setArriving] = useState(true);
  const [greetBoost, setGreetBoost] = useState(false);
  const [autoCycle, setAutoCycle] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [typedText, setTypedText] = useState('Arriving…');
  const [isTyping, setIsTyping] = useState(false);

  const arrivalTimerRef = useRef<number | null>(null);
  const boostTimerRef = useRef<number | null>(null);
  const typeTimerRef = useRef<number | null>(null);
  const cycleTimerRef = useRef<number | null>(null);
  const mutedRef = useRef(false);
  const manualOverrideRef = useRef(false);

  const startTypewriter = useCallback((fullText: string) => {
    clearTimer(typeTimerRef);
    setTypedText('');
    setIsTyping(true);
    let idx = 0;
    typeTimerRef.current = window.setInterval(() => {
      idx = Math.min(fullText.length, idx + 2);
      setTypedText(fullText.slice(0, idx));
      if (idx >= fullText.length) {
        clearTimer(typeTimerRef);
        setIsTyping(false);
      }
    }, 32);
  }, []);

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const speakText = useCallback((text: string) => {
    if (mutedRef.current) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      // A man's voice where the device has one; otherwise its English voice, a little deeper.
      const { voice, pitch } = pickPreferredVoice();
      if (voice) utter.voice = voice;
      utter.lang = voice?.lang.replace('_', '-') || 'en-IN';
      utter.rate = 1.02;
      utter.pitch = pitch;
      utter.onstart = () => setSpeaking(true);
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeaking(false);
    }
  }, []);

  // Arrival, then the greeting wave. Waits until the character is visible.
  useEffect(() => {
    if (!ready || manualOverrideRef.current) return undefined;
    let active = true;
    arrivalTimerRef.current = window.setTimeout(() => {
      if (!active || manualOverrideRef.current) return;
      setArriving(false);
      setActivePose('wave');
      setGreetBoost(true);
      startTypewriter(ARRIVAL_GREETING);
      boostTimerRef.current = window.setTimeout(() => {
        if (active) setGreetBoost(false);
      }, 3200);
    }, 1150);
    return () => {
      active = false;
      clearTimer(arrivalTimerRef);
      clearTimer(boostTimerRef);
    };
  }, [ready, startTypewriter]);

  useEffect(
    () => () => {
      clearTimer(typeTimerRef);
      clearTimer(cycleTimerRef);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    },
    [],
  );

  // Pose loop after the greeting.
  useEffect(() => {
    if (!autoCycle || arriving) return undefined;
    const steps = rigged ? RIGGED_CYCLE : PICTURE_CYCLE;
    let index = 0;
    const schedule = () => {
      cycleTimerRef.current = window.setTimeout(() => {
        index = (index + 1) % steps.length;
        const next = steps[index].pose;
        setActivePose(next);
        const cfg = POSES.find((p) => p.id === next);
        if (cfg) {
          clearTimer(typeTimerRef);
          setIsTyping(false);
          setTypedText(cfg.message);
        }
        schedule();
      }, steps[index].ms);
    };
    schedule();
    return () => clearTimer(cycleTimerRef);
  }, [autoCycle, arriving, rigged]);

  const cancelArrival = useCallback(() => {
    manualOverrideRef.current = true;
    clearTimer(arrivalTimerRef);
    clearTimer(boostTimerRef);
    setArriving(false);
    setAutoCycle(false);
  }, []);

  const handleSelectPose = useCallback(
    (pose: AvatarPoseId) => {
      cancelArrival();
      clearTimer(typeTimerRef);
      setActivePose(pose);
      setGreetBoost(pose === 'wave');
      const cfg = POSES.find((p) => p.id === pose);
      if (cfg) {
        setIsTyping(false);
        setTypedText(cfg.message);
      }
      if (pose === 'wave') {
        boostTimerRef.current = window.setTimeout(() => setGreetBoost(false), 3200);
      }
    },
    [cancelArrival],
  );

  const current = POSES.find((p) => p.id === activePose) ?? POSES[0];

  const handleVoiceGreet = useCallback(() => {
    if (speaking) {
      stopSpeech();
      return;
    }
    setMuted(false);
    mutedRef.current = false;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      speakText(current.speechText);
    } else {
      onFallbackNavigate();
    }
  }, [speaking, stopSpeech, speakText, current.speechText, onFallbackNavigate]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      mutedRef.current = next;
      if (next) stopSpeech();
      return next;
    });
  }, [stopSpeech]);

  return {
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
  };
}
