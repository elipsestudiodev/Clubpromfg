import React, { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export const GOLF_CART_SVG_FRAMES: readonly string[] = Array.from(
  { length: 12 },
  (_, i) => `/loading/golf-cart/svg/frame-${String(i).padStart(2, '0')}.svg`
);

export interface SketchGolfLoadingSvgProps {
  /** Normalized progress from 0 to 1 */
  progress: number;
  /** Whether progress is currently cruising/holding near 92% waiting for 3D stream */
  isHolding?: boolean;
  className?: string;
}

/**
 * Maps normalized progress [0..1] onto the 12 traced SVG frames [0..11]:
 * - 0.00 -> 0.92 : Smoothly advances frame-00 through frame-08 (cart approaching into hero close-up + tire dust)
 * - 0.92 -> 1.00 : Turbo exit burst across frame-08 -> frame-09 -> frame-10 -> frame-11 (speed streaks & dust cloud)
 */
function mapProgressToFrameIndex(p: number): number {
  const t = Math.max(0, Math.min(1, p));
  if (t <= 0.92) {
    // Smooth slight acceleration curve from far-left bend into close-up foreground
    const u = t / 0.92;
    return u * 8.0;
  }
  const burst = (t - 0.92) / 0.08;
  return 8.0 + burst * 3.0;
}

export const SketchGolfLoadingSvg: React.FC<SketchGolfLoadingSvgProps> = ({
  progress,
  isHolding = false,
  className = '',
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const frameLayerRef = useRef<HTMLDivElement>(null);
  const frameImgRefs = useRef<Array<HTMLImageElement | null>>([]);
  const flagAccentRef = useRef<SVGGElement>(null);
  const liveParticlesRef = useRef<SVGGElement>(null);
  const liveSpeedLinesRef = useRef<SVGGElement>(null);

  const progressRef = useRef(progress);
  const isHoldingRef = useRef(isHolding);
  const ambientTimeRef = useRef(0);

  progressRef.current = progress;
  isHoldingRef.current = isHolding;

  // Crisp sketchbook reveal entrance on mount
  useIsomorphicLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        stage,
        { opacity: 0, scale: 0.975 },
        { opacity: 1, scale: 1, duration: 0.55, ease: 'power2.out' }
      );
    }, stageRef);

    return () => ctx.revert();
  }, []);

  // 60fps GSAP ticker driving smooth frame cross-dissolve, micro-camera breathing, live dust flecks & speed accents
  useEffect(() => {
    let lastTick = performance.now();

    const updateFrame = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTick) / 1000);
      lastTick = now;

      const p = Math.max(0, Math.min(1, progressRef.current));
      const holding = isHoldingRef.current;

      const speedMult = p >= 0.92 ? 3.2 : holding ? 1.5 : 1.0 + p * 0.8;
      ambientTimeRef.current += dt * speedMult;
      const tAnim = ambientTimeRef.current;

      // Compute exact continuous frame position [0..11]
      // During hold at 92%, gently breathe around frame 7.85 <-> 8.05 so tires/dust feel alive
      let frameFloat = mapProgressToFrameIndex(p);
      if (holding && p >= 0.9 && p < 0.93) {
        frameFloat = 7.9 + Math.sin(tAnim * 2.4) * 0.14;
      }

      const clampedFrame = Math.max(0, Math.min(11, frameFloat));
      const idxA = Math.floor(clampedFrame);
      const idxB = Math.min(11, idxA + 1);
      const frac = clampedFrame - idxA;
      // Smooth S-curve crossfade so transitions between consecutive SVG frames feel fluid without ghosting
      const blend = frac * frac * (3 - 2 * frac);

      // Update frame opacities directly (zero React re-renders per frame!)
      for (let i = 0; i < 12; i++) {
        const el = frameImgRefs.current[i];
        if (!el) continue;

        if (i === idxA && i === idxB) {
          el.style.opacity = '1';
          el.style.zIndex = '2';
        } else if (i === idxA) {
          el.style.opacity = '1';
          el.style.zIndex = '1';
        } else if (i === idxB) {
          el.style.opacity = blend.toFixed(3);
          el.style.zIndex = '2';
        } else {
          el.style.opacity = '0';
          el.style.zIndex = '0';
        }
      }

      // Subtle continuous camera breathing & engine/road vibration (keeps motion fluid between keyframes)
      if (frameLayerRef.current) {
        const microScale = 1.01 + p * 0.018 + (p >= 0.92 ? ((p - 0.92) / 0.08) * 0.015 : 0);
        const vibrationY =
          p > 0.02 && p < 0.99
            ? Math.sin(tAnim * (p >= 0.92 ? 22 : 12)) * (p >= 0.92 ? 1.5 : 0.75)
            : 0;
        const microTilt =
          p >= 0.92 ? Math.sin(tAnim * 18) * 0.25 : Math.sin(tAnim * 3.5) * 0.12;
        frameLayerRef.current.style.transform = `translate3d(0, ${vibrationY.toFixed(2)}px, 0) scale(${microScale.toFixed(4)}) rotate(${microTilt.toFixed(2)}deg)`;
      }

      // Club Pro golden-yellow waving flag accent synced onto the real flagpole (visible on frames 0-3 and frame 11)
      if (flagAccentRef.current) {
        const flagVisible =
          clampedFrame < 2.6
            ? 1
            : clampedFrame < 3.4
              ? Math.max(0, 1 - (clampedFrame - 2.6) / 0.8)
              : clampedFrame > 10.45
                ? Math.min(1, (clampedFrame - 10.45) / 0.45)
                : 0;
        const flutter = 0.84 + Math.sin(tAnim * 5.2) * 0.16;
        flagAccentRef.current.style.opacity = `${(flagVisible * 0.92).toFixed(3)}`;
        flagAccentRef.current.setAttribute(
          'transform',
          `translate(425, 206) scale(${flutter.toFixed(3)}, 1) translate(-425, -206)`
        );
      }

      // Live 2D vector dust flecks drifting across lower road during Frames 7-11
      if (liveParticlesRef.current) {
        const dustAlpha =
          clampedFrame < 6.4
            ? 0
            : clampedFrame < 9.5
              ? Math.min(1, (clampedFrame - 6.4) / 1.8)
              : Math.max(0.35, 1 - (clampedFrame - 9.5) * 0.35);
        const driftX = -((tAnim * 42) % 36);
        const driftY = Math.sin(tAnim * 4.5) * 3;
        liveParticlesRef.current.style.opacity = `${(dustAlpha * 0.85).toFixed(3)}`;
        liveParticlesRef.current.setAttribute(
          'transform',
          `translate(${driftX.toFixed(1)}, ${driftY.toFixed(1)})`
        );
      }

      // Dynamic 2D pencil speed accent streaks during Frames 9 -> 11 acceleration burst
      if (liveSpeedLinesRef.current) {
        const speedAlpha =
          clampedFrame < 8.4
            ? 0
            : clampedFrame < 10.3
              ? Math.min(1, (clampedFrame - 8.4) / 0.8)
              : Math.max(0, 1 - (clampedFrame - 10.3) / 0.7);
        const streakShift = -((tAnim * 180) % 70);
        liveSpeedLinesRef.current.style.opacity = `${(speedAlpha * 0.72).toFixed(3)}`;
        liveSpeedLinesRef.current.setAttribute('transform', `translate(${streakShift.toFixed(1)}, 0)`);
      }
    };

    gsap.ticker.add(updateFrame);
    updateFrame();

    return () => {
      gsap.ticker.remove(updateFrame);
    };
  }, []);

  return (
    <div
      ref={stageRef}
      className={`relative aspect-square w-full mx-auto overflow-hidden rounded-[22px] border border-[#e5e7eb] bg-[#FCFBF8] shadow-[0_14px_40px_rgba(17,20,24,0.08)] ${className}`}
      role="img"
      aria-label="Animated 2D pencil-stroke SVG golf cart driving along a golf course path"
    >
      {/* Stacked 12 High-Detail Traced Vector SVG Frames */}
      <div
        ref={frameLayerRef}
        className="absolute inset-0 w-full h-full will-change-transform origin-center"
      >
        {GOLF_CART_SVG_FRAMES.map((src, idx) => (
          <img
            key={src}
            ref={(el) => {
              frameImgRefs.current[idx] = el;
            }}
            src={src}
            alt=""
            aria-hidden="true"
            draggable={false}
            decoding="async"
            loading="eager"
            className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
            style={{
              opacity: idx === 0 ? 1 : 0,
              zIndex: idx === 0 ? 2 : 0,
            }}
          />
        ))}

        {/* Live 60fps 2D Vector Accent Overlay (Club Pro yellow waving flag, animated dust motes & speed streaks) */}
        <svg
          viewBox="0 0 540 540"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute inset-0 w-full h-full pointer-events-none select-none z-10"
          aria-hidden="true"
        >
          {/* Subtle Club Pro Yellow Flag Pennant Highlight pinned onto the golf flagstick */}
          <g ref={flagAccentRef} opacity="0.92">
            <path
              d="M 424 205 L 439 208.5 L 435 214.5 L 424 216.5 Z"
              fill="#FFD200"
              fillOpacity="0.92"
              stroke="#181C22"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </g>

          {/* Animated 2D-Stroke Floating Tire Dust Motes (Frames 7 -> 11) */}
          <g ref={liveParticlesRef} opacity="0" stroke="#4B525D" strokeLinecap="round">
            <path d="M 248 446 C 264 438, 286 440, 298 448" strokeWidth="1.4" opacity="0.65" />
            <path d="M 314 468 C 334 458, 362 460, 382 470" strokeWidth="1.5" opacity="0.7" />
            <path d="M 398 486 C 422 476, 450 478, 472 488" strokeWidth="1.5" opacity="0.65" />
            <circle cx="272" cy="428" r="1.7" fill="#3B414B" stroke="none" />
            <circle cx="318" cy="442" r="2" fill="#3B414B" stroke="none" />
            <circle cx="358" cy="456" r="1.6" fill="#4B525D" stroke="none" />
            <circle cx="416" cy="462" r="2.1" fill="#3B414B" stroke="none" />
            <circle cx="468" cy="474" r="1.8" fill="#4B525D" stroke="none" />
          </g>

          {/* Dynamic Horizontal 2D Pencil Speed-Streak Accents (Frames 9 -> 11) */}
          <g ref={liveSpeedLinesRef} opacity="0" stroke="#22262E" strokeLinecap="round">
            <line x1="170" y1="118" x2="360" y2="108" strokeWidth="1.3" strokeDasharray="48 16 26 14" opacity="0.6" />
            <line x1="145" y1="172" x2="350" y2="162" strokeWidth="1.5" strokeDasharray="58 18 30 14" opacity="0.68" />
            <line x1="185" y1="234" x2="390" y2="226" strokeWidth="1.35" strokeDasharray="44 16 36 14" opacity="0.62" />
            <line x1="210" y1="308" x2="420" y2="302" strokeWidth="1.45" strokeDasharray="54 18 28 14" opacity="0.65" />
            <line x1="240" y1="382" x2="450" y2="378" strokeWidth="1.4" strokeDasharray="46 16 32 14" opacity="0.6" />
          </g>
        </svg>
      </div>

      {/* Ultra-subtle inner paper frame highlight */}
      <div
        className="pointer-events-none absolute inset-0 rounded-[22px] ring-1 ring-inset ring-black/[0.06] z-20"
        aria-hidden="true"
      />
    </div>
  );
};

export default SketchGolfLoadingSvg;
