import {
  useEffect,
  useRef,
  useState,
  useImperativeHandle,
  forwardRef,
} from 'react';
import gsap from 'gsap';
import StrokeGolfCartScene from './strokeCart/StrokeGolfCartScene';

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
  /**
   * `card`: the scene sits in a rounded 16:9 panel above the bar.
   * `background`: the scene fills the nearest positioned ancestor behind the UI.
   */
  sceneVariant?: 'card' | 'background';
}

function getLoadingStatusLabel(pct: number): string {
  if (pct < 20) return 'Sketching your golf course scene...';
  if (pct < 48) return 'Rolling your custom golf cart into view...';
  if (pct < 76) return 'Preparing 3D studio lighting & materials...';
  if (pct < 93) return 'Connecting to live 3D configurator...';
  return 'Ready to roll!';
}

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
      sceneVariant = 'card',
    },
    ref
  ) => {
    const [normProgress, setNormProgress] = useState(
      controlledProgress !== undefined ? Math.max(0, Math.min(1, controlledProgress / 100)) : 0
    );
    // Holding state is tracked for the 92% wait; the scene keeps the rim spinning on its own clock.
    const [, setIsHolding] = useState(false);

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

    const applyProgress = (norm: number) => {
      const clamped = Math.max(0, Math.min(1, norm));
      setNormProgress(clamped);
      const pct = Math.round(clamped * 100);
      onProgressUpdateRef.current?.(pct);
    };

    // Main GSAP drive animation (0 -> 92% hold, or 0 -> 100% full cycle)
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
        ease: waitForExternalReady ? 'power1.out' : 'power1.inOut',
        repeat: loop && !waitForExternalReady ? -1 : 0,
        repeatDelay: loop ? 0.9 : 0,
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

    // When external 3D stream signals ready, trigger dramatic Frame 10 -> 11 exit burst (92% -> 100%)
    useEffect(() => {
      if (!waitForExternalReady || !isExternalReady || hasCompletedRef.current) return;

      timelineRef.current?.kill();
      setIsHolding(false);

      // Finish the scene from wherever it is: camera pulls back from the rim and the
      // cart rolls off to the right at an unhurried pace.
      const startVal = progressObj.current.value;

      timelineRef.current = gsap.to(progressObj.current, {
        value: 1,
        duration: 2.6 + Math.max(0, 0.92 - startVal) * 5,
        ease: 'power1.inOut',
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

    return (
      <div
        className={`${sceneVariant === 'background' ? '' : 'relative '}w-full flex flex-col items-center ${className}`}
      >
        {/* Code-driven stroke-only golf cart scene (3D model projected to SVG every frame) */}
        {sceneVariant === 'background' ? (
          <StrokeGolfCartScene progress={normProgress} variant="background" className="z-0" />
        ) : (
          <StrokeGolfCartScene progress={normProgress} className="w-full max-w-[680px] lg:max-w-[720px]" />
        )}

        {/* Sleek Club Pro Yellow Progress Track & Percentage Readout */}
        <div
          className={`relative z-10 w-full max-w-[680px] lg:max-w-[720px] px-0.5 ${
            sceneVariant === 'background' ? '' : 'mt-4 sm:mt-4.5'
          }`}
        >
          <div className="flex items-center justify-between gap-3 mb-2">
            <span className="text-[11.5px] sm:text-xs font-medium text-[#5B6270] truncate">
              {getLoadingStatusLabel(pct)}
            </span>
            <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full bg-[#111418] text-[#FFD200] text-[11px] sm:text-xs font-bold tabular-nums tracking-wide shrink-0">
              {pct}%
            </span>
          </div>

          <div className="w-full h-[7px] rounded-full bg-[#EFECE3] overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-75 ease-linear"
              style={{
                width: `${pct}%`,
                background: 'linear-gradient(90deg, #EAB800 0%, #FFD200 60%, #FFE047 100%)',
              }}
            />
          </div>
        </div>
      </div>
    );
  }
);

LoadingProgressSvg.displayName = 'LoadingProgressSvg';
export default LoadingProgressSvg;
