import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { AvatarPoseId } from '@/features/portfolio/AvatarStageProps';
import {
  ARRIVAL_GREETING,
  ARRIVAL_SPEECH,
  pickPreferredVoice,
  POSES,
} from '@/features/portfolio/avatarConfig';

function clearTimer(ref: MutableRefObject<number | null>) {
  if (ref.current !== null) {
    window.clearTimeout(ref.current);
    window.clearInterval(ref.current);
    ref.current = null;
  }
}

export function useAvatarGreeting(onFallbackNavigate: () => void) {
  const [activePose, setActivePose] = useState<AvatarPoseId>('walk');
  const [arriving, setArriving] = useState(true);
  const [greetBoost, setGreetBoost] = useState(false);
  const [autoCycle, setAutoCycle] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [voiceArmed, setVoiceArmed] = useState(false);
  const [typedText, setTypedText] = useState('Walking in…');
  const [isTyping, setIsTyping] = useState(false);

  const arrivalTimerRef = useRef<number | null>(null);
  const boostTimerRef = useRef<number | null>(null);
  const typeTimerRef = useRef<number | null>(null);
  const watchdogRef = useRef<number | null>(null);
  const mutedRef = useRef(false);
  const manualOverrideRef = useRef(false);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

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

  const speakText = useCallback((text: string, isAuto: boolean) => {
    if (mutedRef.current) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    clearTimer(watchdogRef);
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voice = pickPreferredVoice();
      if (voice) utter.voice = voice;
      utter.lang = voice?.lang || 'en-IN';
      utter.rate = 1.02;
      let started = false;

      utter.onstart = () => {
        started = true;
        clearTimer(watchdogRef);
        setSpeaking(true);
        setVoiceArmed(false);
      };
      utter.onend = () => {
        clearTimer(watchdogRef);
        setSpeaking(false);
      };
      utter.onerror = () => {
        clearTimer(watchdogRef);
        setSpeaking(false);
        if (isAuto && !mutedRef.current) {
          setVoiceArmed(true);
        }
      };

      window.speechSynthesis.speak(utter);

      if (isAuto) {
        watchdogRef.current = window.setTimeout(() => {
          if (!started && !mutedRef.current) {
            try {
              window.speechSynthesis.cancel();
            } catch {
              // Silent autoplay fallback
            }
            setVoiceArmed(true);
          }
        }, 450);
      }
    } catch {
      if (isAuto && !mutedRef.current) {
        setVoiceArmed(true);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    arrivalTimerRef.current = window.setTimeout(() => {
      if (!active || manualOverrideRef.current) return;
      setArriving(false);
      setActivePose('wave');
      setGreetBoost(true);
      startTypewriter(ARRIVAL_GREETING);
      speakText(ARRIVAL_SPEECH, true);

      boostTimerRef.current = window.setTimeout(() => {
        if (active) setGreetBoost(false);
      }, 4200);
    }, 1150);

    return () => {
      active = false;
      clearTimer(arrivalTimerRef);
      clearTimer(boostTimerRef);
      clearTimer(typeTimerRef);
      clearTimer(watchdogRef);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [speakText, startTypewriter]);

  useEffect(() => {
    if (!voiceArmed || muted) return;
    const triggerOnGesture = (ev: Event) => {
      setVoiceArmed(false);
      const target = ev.target instanceof Element ? ev.target : null;
      // If visitor clicked a button directly, let that control act without hijacking speech
      if (target?.closest('button, a, input, textarea, select')) return;
      if (!mutedRef.current) {
        speakText(ARRIVAL_SPEECH, false);
      }
    };
    window.addEventListener('click', triggerOnGesture, { once: true });
    window.addEventListener('keydown', triggerOnGesture, { once: true });
    return () => {
      window.removeEventListener('click', triggerOnGesture);
      window.removeEventListener('keydown', triggerOnGesture);
    };
  }, [voiceArmed, muted, speakText]);

  useEffect(() => {
    if (!autoCycle || arriving) return;
    const timer = window.setInterval(() => {
      setActivePose((prev) => {
        const next =
          prev === 'wave' ? 'laptop' : prev === 'laptop' ? 'architect' : prev === 'architect' ? 'walk' : 'wave';
        const cfg = POSES.find((p) => p.id === next);
        if (cfg) {
          clearTimer(typeTimerRef);
          setIsTyping(false);
          setTypedText(cfg.message);
        }
        return next;
      });
    }, 7600);
    return () => window.clearInterval(timer);
  }, [autoCycle, arriving]);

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
      setVoiceArmed(false);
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
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setSpeaking(false);
      return;
    }
    setMuted(false);
    mutedRef.current = false;
    setVoiceArmed(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      speakText(current.speechText, false);
    } else {
      onFallbackNavigate();
    }
  }, [speaking, speakText, current.speechText, onFallbackNavigate]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      mutedRef.current = next;
      if (next) {
        setVoiceArmed(false);
        setSpeaking(false);
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      }
      return next;
    });
  }, []);

  return {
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
  };
}
