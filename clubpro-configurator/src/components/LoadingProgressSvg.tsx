import {
  useEffect,
  useRef,
  useState,
  useImperativeHandle,
  forwardRef,
} from 'react';
import gsap from 'gsap';
import RadialCardsLoadingStage from './RadialCardsLoadingStage';

export interface LoadingProgressSvgHandle {
  play: () => void;
  pause: () => void;
  restart: () => void;
  seek: (progress: number) => void;
  setProgress: (progress: number) => void;
}

export interface LoadingProgressSvgProps {
  /** Initial or controlled progress (0 to 100). If omitted, GSAP auto-animates */
  progress?: number;
  /** Duration in seconds for full 0 -> 100 animation (default: 13) */
  duration?: number;
  /** Whether to start animation automatically on mount (default: true) */
  autoPlay?: boolean;
  /** Whether the animation should loop (default: false) */
  loop?: boolean;
  /** Callback fired on each progress update with current value (0 - 100) */
  onProgressUpdate?: (value: number) => void;
  /** Callback fired when progress reaches 100% */
  onComplete?: () => void;
  /** Retained for backwards compatibility */
  mode?: 'docked' | 'travel';
  /** Extra CSS class */
  className?: string;
  /** Retained for backwards compatibility */
  forceMobile?: boolean;
  /** When true, progress pauses near 92% until isExternalReady becomes true */
  waitForExternalReady?: boolean;
  /** Signals that external stream/app finished loading and progress should finish to 100% */
  isExternalReady?: boolean;
  /** Retained for backwards compatibility with legacy LoadingProgressSvg.old */
  sceneVariant?: 'card' | 'background';
}

const HOLDING_MESSAGES = [
  'Preparing enclosures, accessories and customization options...',
  'Connecting to live 3D golf cart studio...',
  'Finalizing real-time 3D cart preview...',
] as const;

export const LoadingProgressSvg = forwardRef<LoadingProgressSvgHandle, LoadingProgressSvgProps>(
  (
    {
      progress: controlledProgress,
      duration = 13,
      autoPlay = true,
      loop = false,
      onProgressUpdate,
      onComplete,
      className = '',
      waitForExternalReady = false,
      isExternalReady = false,
    },
    ref
  ) => {
    const isControlled = controlledProgress !== undefined;

    const [normProgress, setNormProgress] = useState(
      isControlled ? Math.max(0, Math.min(1, controlledProgress / 100)) : 0
    );
    const [isHolding, setIsHolding] = useState(false);
    const [holdMsgIdx, setHoldMsgIdx] = useState(0);

    const timelineRef = useRef<gsap.core.Tween | null>(null);
    const progressObj = useRef({ value: normProgress });
    const hasCompletedRef = useRef(false);
    const onCompleteRef = useRef(onComplete);
    const onProgressUpdateRef = useRef(onProgressUpdate);

    useEffect(() => {
      onCompleteRef.current = onComplete;
    }, [onComplete]);

    useEffect(() => {
      onProgressUpdateRef.current = onProgressUpdate;
    }, [onProgressUpdate]);

    // Cycle status copy subtly if waiting at 92% for external 3D stream
    useEffect(() => {
      if (!isHolding) {
        setHoldMsgIdx(0);
        return;
      }
      const id = window.setInterval(() => {
        setHoldMsgIdx((prev) => (prev + 1) % HOLDING_MESSAGES.length);
      }, 2800);
      return () => window.clearInterval(id);
    }, [isHolding]);

    const applyProgress = (norm: number) => {
      const clamped = Math.max(0, Math.min(1, norm));
      setNormProgress(clamped);
      const pct = Math.round(clamped * 100);
      onProgressUpdateRef.current?.(pct);
    };

    // Main GSAP progress animation (0 -> 92% hold, or 0 -> 100% full cycle)
    useEffect(() => {
      if (controlledProgress !== undefined) {
        const val = Math.max(0, Math.min(1, controlledProgress / 100));
        progressObj.current.value = val;
        applyProgress(val);
        setIsHolding(false);
        return;
      }

      if (!autoPlay || hasCompletedRef.current) return;

      timelineRef.current?.kill();

      if (waitForExternalReady && isExternalReady) {
        return;
      }

      const targetValue = waitForExternalReady ? 0.92 : 1;
      const startValue = progressObj.current.value > 0 ? progressObj.current.value : 0;
      const remainingDuration = Math.max(0.6, duration * (1 - startValue));

      setIsHolding(false);
      applyProgress(startValue);

      timelineRef.current = gsap.to(progressObj.current, {
        value: targetValue,
        duration: remainingDuration,
        ease: waitForExternalReady ? 'power2.out' : 'power1.inOut',
        repeat: loop && !waitForExternalReady ? -1 : 0,
        repeatDelay: loop ? 1.1 : 0,
        onUpdate: () => {
          applyProgress(progressObj.current.value);
        },
        onComplete: () => {
          if (waitForExternalReady) {
            setIsHolding(true);
            return;
          }
          if (!hasCompletedRef.current && !loop) {
            hasCompletedRef.current = true;
            applyProgress(1);
            onCompleteRef.current?.();
          }
        },
      });

      return () => {
        timelineRef.current?.kill();
      };
    }, [controlledProgress, autoPlay, duration, loop, waitForExternalReady]);

    // When external 3D stream signals ready, smoothly finish to 100%
    useEffect(() => {
      if (!waitForExternalReady || !isExternalReady || hasCompletedRef.current) return;

      timelineRef.current?.kill();
      setIsHolding(false);

      timelineRef.current = gsap.to(progressObj.current, {
        value: 1,
        duration: 0.55,
        ease: 'power2.out',
        onUpdate: () => {
          applyProgress(progressObj.current.value);
        },
        onComplete: () => {
          if (!hasCompletedRef.current) {
            hasCompletedRef.current = true;
            applyProgress(1);
            onCompleteRef.current?.();
          }
        },
      });
    }, [waitForExternalReady, isExternalReady]);

    useImperativeHandle(ref, () => ({
      play: () => timelineRef.current?.play(),
      pause: () => timelineRef.current?.pause(),
      restart: () => {
        hasCompletedRef.current = false;
        setIsHolding(false);
        if (timelineRef.current) {
          timelineRef.current.restart();
        } else {
          progressObj.current.value = 0;
          applyProgress(0);
        }
      },
      seek: (p: number) => {
        const val = Math.max(0, Math.min(1, p));
        if (timelineRef.current) {
          timelineRef.current.progress(val);
        } else {
          progressObj.current.value = val;
          applyProgress(val);
        }
      },
      setProgress: (pct: number) => {
        const val = Math.max(0, Math.min(100, pct)) / 100;
        progressObj.current.value = val;
        applyProgress(val);
      },
    }));

    const pct = Math.round(normProgress * 100);
    const statusText =
      pct >= 100
        ? 'Your custom golf cart build is ready!'
        : isHolding
          ? HOLDING_MESSAGES[holdMsgIdx]
          : 'Preparing enclosures, accessories and customization options...';

    return (
      <RadialCardsLoadingStage
        progress={normProgress}
        isHolding={isHolding}
        statusText={statusText}
        className={className}
      />
    );
  }
);

LoadingProgressSvg.displayName = 'LoadingProgressSvg';
export default LoadingProgressSvg;
