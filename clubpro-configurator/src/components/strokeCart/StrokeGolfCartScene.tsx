import React, { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { createStrokeCartScene, SCENE_SHOTS, SCENE_VIEWBOX } from './strokeCartEngine';

export interface StrokeGolfCartSceneProps {
  /** Normalized loading progress, 0 to 1. Drives the scene timeline. */
  progress: number;
  /** `card`: rounded 16:9 panel. `background`: fills its positioned parent edge to edge. */
  variant?: 'card' | 'background';
  /** Line weight multiplier for the whole drawing (default 1.35). */
  inkScale?: number;
  className?: string;
}

/** Progress at which the cart sits on the rim close-up and waits (matches the loader's 92% hold). */
const HOLD_AT = 0.92;

/**
 * Maps loading progress onto scene time:
 *   0 → 0.92 : approach (shot A) and the camera glide onto the front rim (shot B)
 *   0.92 → 1 : camera pulls back, cart rolls off frame right (shot C)
 */
function progressToSceneTime(p: number): number {
  const t = Math.max(0, Math.min(1, p));
  if (t <= HOLD_AT) return (t / HOLD_AT) * (SCENE_SHOTS.C[0] - 0.001);
  return SCENE_SHOTS.C[0] + ((t - HOLD_AT) / (1 - HOLD_AT)) * (SCENE_SHOTS.D[0] - SCENE_SHOTS.C[0]);
}

/**
 * Code-driven stroke-only golf cart scene. Every frame the cart's small 3D model is
 * projected through an eye-level camera and redrawn as SVG paths, so nothing here is a
 * pre-rendered image.
 */
export const StrokeGolfCartScene: React.FC<StrokeGolfCartSceneProps> = ({
  progress,
  variant = 'card',
  inkScale = 1.35,
  className = '',
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<SVGGElement>(null);
  const fxRef = useRef<SVGGElement>(null);
  const cartRef = useRef<SVGGElement>(null);
  const fx2Ref = useRef<SVGGElement>(null);
  const progressRef = useRef(progress);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const tween = gsap.fromTo(
      stage,
      { opacity: 0, scale: 0.975 },
      { opacity: 1, scale: 1, duration: 0.55, ease: 'power2.out' }
    );
    return () => {
      tween.kill();
    };
  }, []);

  useEffect(() => {
    const bg = bgRef.current;
    const fx = fxRef.current;
    const cart = cartRef.current;
    const fx2 = fx2Ref.current;
    if (!bg || !fx || !cart || !fx2) return;

    const scene = createStrokeCartScene({ bg, fx, cart, fx2 }, { inkScale });
    // Real-time clock for the rim close-up, so the hold → spin keeps its pace
    // even while loading progress crawls or holds at 92%.
    let spinClock = 0;
    let last = performance.now();

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = progressToSceneTime(progressRef.current);
      if (t < SCENE_SHOTS.B[0]) spinClock = 0;
      else if (t < SCENE_SHOTS.C[0]) spinClock += dt;
      scene.render(t, { spinTime: t >= SCENE_SHOTS.B[0] && t < SCENE_SHOTS.C[0] ? spinClock : undefined });
    };

    gsap.ticker.add(tick);
    tick();
    return () => {
      gsap.ticker.remove(tick);
    };
  }, [inkScale]);

  return (
    <div
      ref={stageRef}
      className={`${
        variant === 'background'
          ? 'absolute inset-0 w-full h-full'
          : 'relative aspect-video w-full mx-auto rounded-[22px] border border-[#e5e7eb] shadow-[0_14px_40px_rgba(17,20,24,0.08)]'
      } overflow-hidden bg-white ${className}`}
      role="img"
      aria-label="Line-art golf cart drives in from the distance, the camera glides in to its spinning front wheel, then the cart rolls off to the right"
    >
      <svg
        viewBox={`0 0 ${SCENE_VIEWBOX.w} ${SCENE_VIEWBOX.h}`}
        preserveAspectRatio="xMidYMid slice"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute inset-0 w-full h-full select-none pointer-events-none"
        aria-hidden="true"
      >
        <rect width={SCENE_VIEWBOX.w} height={SCENE_VIEWBOX.h} fill="#fff" />
        <g ref={bgRef} fill="none" stroke="#141414" strokeLinecap="round" strokeLinejoin="round" />
        <g ref={fxRef} fill="none" stroke="#141414" strokeLinecap="round" />
        <g ref={cartRef} strokeLinecap="round" strokeLinejoin="round" />
        <g ref={fx2Ref} fill="none" stroke="#141414" strokeLinecap="round" />
      </svg>
    </div>
  );
};

export default StrokeGolfCartScene;
