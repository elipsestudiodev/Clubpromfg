import {
  useEffect,
  useRef,
  useState,
  useImperativeHandle,
  forwardRef,
} from 'react';
import gsap from 'gsap';
import WheelLoadingSvg, { MiniRollingTyreSvg } from './WheelLoadingSvg';
import { WHEEL_SPECS } from './WheelVariants2D';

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

const STAGE_MESSAGES = [
  'Loading your configurator experience...',
  'Fitting custom tires & alloy rims...',
  'Preparing enclosures, colors & accessories...',
  'Calibrating 3D studio lighting & reflections...',
  'Connecting to live 3D golf cart studio...',
] as const;

const HOLDING_MESSAGES = [
  'Connecting to live 3D golf cart studio...',
  'Finalizing real-time 3D cart preview...',
  'Syncing custom finishes & accessories...',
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
    const [activeVariantIdx, setActiveVariantIdx] = useState(0);

    const timelineRef = useRef<gsap.core.Tween | null>(null);
    const progressObj = useRef({ value: normProgress });
    const hasCompletedRef = useRef(false);
    const onCompleteRef = useRef(onComplete);
    const onProgressUpdateRef = useRef(onProgressUpdate);

    // Refs for the mini rolling tyre on the progress bar
    const miniTyreRef = useRef<HTMLDivElement>(null);
    const normProgressRef = useRef(normProgress);
    const isHoldingRef = useRef(isHolding);
    const isControlledRef = useRef(isControlled);
    const idleSpinDegRef = useRef(0);

    normProgressRef.current = normProgress;
    isHoldingRef.current = isHolding;
    isControlledRef.current = isControlled;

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
      }, 2600);
      return () => window.clearInterval(id);
    }, [isHolding]);

    // Roll the mini tyre along the progress bar in sync with progress (+ gentle spin while holding/static)
    useEffect(() => {
      let lastTime = performance.now();

      const tick = () => {
        const now = performance.now();
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        const p = Math.max(0, Math.min(1, normProgressRef.current));
        const holding = isHoldingRef.current;
        const controlled = isControlledRef.current;

        if (p < 0.999 && (holding || controlled)) {
          idleSpinDegRef.current = (idleSpinDegRef.current + (holding ? 85 : 65) * dt) % 360;
        }

        // 4 full clockwise rotations across the bar (1440 deg) + subtle live spin when paused/holding
        const totalDeg = p * 1440 + idleSpinDegRef.current;

        if (miniTyreRef.current) {
          miniTyreRef.current.style.transform = `rotate3d(0, 0, 1, ${totalDeg.toFixed(2)}deg)`;
        }
      };

      gsap.ticker.add(tick);
      return () => {
        gsap.ticker.remove(tick);
      };
    }, []);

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
    const exactPct = Math.max(0, Math.min(100, normProgress * 100));

    // Dynamic status message displayed beneath the progress bar
    const statusText =
      pct >= 100
        ? 'Your custom golf cart is ready!'
        : isHolding
        ? HOLDING_MESSAGES[holdMsgIdx]
        : STAGE_MESSAGES[Math.min(STAGE_MESSAGES.length - 1, Math.floor(normProgress * STAGE_MESSAGES.length))];

    return (
      <div className={`relative w-full flex flex-col items-center ${className}`}>
        {/* 1. Center Slow-Spinning 2D Vector Transforming Wheels + 48-Tick Radial Progress Gauge */}
        <WheelLoadingSvg
          progress={normProgress}
          isHolding={isHolding}
          isControlled={isControlled}
          onVariantChange={setActiveVariantIdx}
          className="w-[245px] h-[245px] sm:w-[295px] sm:h-[295px] md:w-[330px] md:h-[330px]"
        />

        {/* 2. Progress Bar with Rolling Mini Tyre + Inline Right-Aligned Percentage */}
        <div className="w-full max-w-[400px] sm:max-w-[540px] md:max-w-[620px] flex items-center gap-5 sm:gap-6 mt-7 sm:mt-9">
          {/* Bar Track + Yellow Progress Fill + Rolling Mini Tyre */}
          <div className="relative flex-1 flex items-center h-[32px] sm:h-[36px]">
            <div className="w-full h-[12px] sm:h-[14px] rounded-full bg-[#E5E7EB] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#FFD200] will-change-[width]"
                style={{ width: `${exactPct.toFixed(2)}%` }}
              />
            </div>

            {/* Mini Spinning Tyre moving smoothly at the leading edge of the fill */}
            <div
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-10 will-change-[left]"
              style={{ left: `${exactPct.toFixed(2)}%` }}
            >
              <div
                ref={miniTyreRef}
                className="w-[28px] h-[28px] sm:w-[32px] sm:h-[32px] drop-shadow-[0_2px_4px_rgba(17,20,24,0.26)] will-change-transform"
              >
                <MiniRollingTyreSvg
                  className="w-full h-full"
                  rimColor={WHEEL_SPECS[activeVariantIdx]?.miniRimColor ?? '#E6E9EE'}
                />
              </div>
            </div>
          </div>

          {/* Bold Percentage Aligned to the Right of the Progress Bar */}
          <div
            id="loading-percentage"
            className="shrink-0 min-w-[54px] sm:min-w-[66px] text-right text-[22px] sm:text-[26px] md:text-[28px] font-extrabold text-[#111418] tracking-tight tabular-nums leading-none"
          >
            {pct}%
          </div>
        </div>

        {/* 3. Dynamic Changing Status Text Below Progress Bar */}
        <div className="mt-4 sm:mt-5 min-h-[26px] flex items-center justify-center px-2">
          <p
            key={statusText}
            className="text-[14px] sm:text-[15.5px] md:text-[16.5px] text-[#373D47] font-medium tracking-[-0.005em] text-center animate-[cpStatusIn_360ms_cubic-bezier(0.22,1,0.36,1)_both]"
          >
            {statusText}
          </p>
        </div>
      </div>
    );
  }
);

LoadingProgressSvg.displayName = 'LoadingProgressSvg';
export default LoadingProgressSvg;
