import React, { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  WHEEL_SPECS,
  Wheel2DDefs,
  OuterTreadLugs2D,
  SidewallDetail2D,
  RimDesign2D,
} from './WheelVariants2D';

export interface WheelLoadingSvgProps {
  /** Normalized progress from 0 to 1 */
  progress: number;
  /** Whether progress is holding near 92% waiting for 3D stream */
  isHolding?: boolean;
  /** Whether progress is driven statically (e.g. ?p=29 preview) */
  isControlled?: boolean;
  /** Optional callback whenever the active tyre/rim archetype changes */
  onVariantChange?: (variantIndex: number) => void;
  className?: string;
}

const TOTAL_TICKS = 48;

/**
 * Memoized pure-SVG 2D vector wheel core.
 * Only re-renders when `activeWheelIndex` changes (4 times per full load instead of 60x/sec),
 * and rotates smoothly on its own GPU-composited `rotate3d` layer with zero SVG filter lag.
 */
const MorphingWheel2DCore = memo<{
  activeWheelIndex: number;
  wheelStageRef: React.RefObject<HTMLDivElement | null>;
  showPulseRing?: boolean;
}>(({ activeWheelIndex, wheelStageRef, showPulseRing = true }) => {
  const outerRubberRef = useRef<SVGCircleElement>(null);
  const rimBarrelRef = useRef<SVGCircleElement>(null);
  const pulseRingRef = useRef<SVGCircleElement>(null);
  const treadRefs = useRef<(SVGGElement | null)[]>([]);
  const sidewallRefs = useRef<(SVGGElement | null)[]>([]);
  const rimRefs = useRef<(SVGGElement | null)[]>([]);
  const morphTlRef = useRef<gsap.core.Timeline | null>(null);

  // Capture initial index ONCE so React never overwrites GSAP-controlled r/opacity/transform attrs
  const initialIndexRef = useRef<number>(activeWheelIndex);
  const prevIndexRef = useRef<number>(activeWheelIndex);
  const shellStateRef = useRef({
    outerR: WHEEL_SPECS[initialIndexRef.current].outerR,
    rimR: WHEEL_SPECS[initialIndexRef.current].rimR,
  });

  // Initial mount: position active 2D SVG wheel cleanly without any flash
  useLayoutEffect(() => {
    const initialIdx = initialIndexRef.current;
    const spec = WHEEL_SPECS[initialIdx];
    shellStateRef.current.outerR = spec.outerR;
    shellStateRef.current.rimR = spec.rimR;

    if (outerRubberRef.current) {
      outerRubberRef.current.setAttribute('r', spec.outerR.toFixed(2));
    }
    if (rimBarrelRef.current) {
      rimBarrelRef.current.setAttribute('r', spec.rimR.toFixed(2));
    }
    if (pulseRingRef.current) {
      pulseRingRef.current.setAttribute('r', (spec.rimR + 1.5).toFixed(2));
      gsap.set(pulseRingRef.current, { autoAlpha: 0 });
    }

    WHEEL_SPECS.forEach((_, idx) => {
      const treadEl = treadRefs.current[idx];
      const sidewallEl = sidewallRefs.current[idx];
      const rimEl = rimRefs.current[idx];
      const isInit = idx === initialIdx;

      if (treadEl) {
        gsap.set(treadEl, {
          autoAlpha: isInit ? 1 : 0,
          scale: isInit ? 1 : 0.86,
          svgOrigin: '160 160',
        });
      }
      if (sidewallEl) {
        gsap.set(sidewallEl, {
          autoAlpha: isInit ? 1 : 0,
          scale: isInit ? 1 : 0.92,
          svgOrigin: '160 160',
        });
      }
      if (rimEl) {
        gsap.set(rimEl, {
          autoAlpha: isInit ? 1 : 0,
          scale: isInit ? 1 : 0.78,
          rotation: 0,
          svgOrigin: '160 160',
        });
      }
    });

    prevIndexRef.current = initialIdx;
  }, []);

  // Choreographed 2D SVG mechanical wheel transformation (NO muddy double-exposure ghosting!)
  useEffect(() => {
    const prevIdx = prevIndexRef.current;
    const nextIdx = activeWheelIndex;
    if (prevIdx === nextIdx) return;

    prevIndexRef.current = nextIdx;
    morphTlRef.current?.kill();

    const nextSpec = WHEEL_SPECS[nextIdx];
    const prevTread = treadRefs.current[prevIdx];
    const nextTread = treadRefs.current[nextIdx];
    const prevSidewall = sidewallRefs.current[prevIdx];
    const nextSidewall = sidewallRefs.current[nextIdx];
    const prevRim = rimRefs.current[prevIdx];
    const nextRim = rimRefs.current[nextIdx];

    // Hide all unrelated layers immediately (autoAlpha sets visibility:hidden for zero paint cost)
    WHEEL_SPECS.forEach((_, idx) => {
      if (idx !== prevIdx && idx !== nextIdx) {
        if (treadRefs.current[idx]) gsap.set(treadRefs.current[idx], { autoAlpha: 0, scale: 0.86 });
        if (sidewallRefs.current[idx]) gsap.set(sidewallRefs.current[idx], { autoAlpha: 0, scale: 0.92 });
        if (rimRefs.current[idx]) gsap.set(rimRefs.current[idx], { autoAlpha: 0, scale: 0.78, rotation: 0 });
      }
    });

    const tl = gsap.timeline();
    morphTlRef.current = tl;

    // 1. Continuously morph rubber sidewall thickness & inner rim seat diameter
    tl.to(
      shellStateRef.current,
      {
        outerR: nextSpec.outerR,
        rimR: nextSpec.rimR,
        duration: 0.5,
        ease: 'power3.inOut',
        onUpdate: () => {
          if (outerRubberRef.current) {
            outerRubberRef.current.setAttribute('r', shellStateRef.current.outerR.toFixed(2));
          }
          if (rimBarrelRef.current) {
            rimBarrelRef.current.setAttribute('r', shellStateRef.current.rimR.toFixed(2));
          }
          if (pulseRingRef.current) {
            pulseRingRef.current.setAttribute('r', (shellStateRef.current.rimR + 1.5).toFixed(2));
          }
        },
      },
      0
    );

    // 2. Retract outgoing perimeter tread blocks & sidewall details cleanly into casing
    if (prevTread) {
      tl.to(
        prevTread,
        {
          scale: 0.86,
          autoAlpha: 0,
          duration: 0.2,
          ease: 'power2.in',
          svgOrigin: '160 160',
        },
        0
      );
    }
    if (prevSidewall) {
      tl.to(
        prevSidewall,
        {
          scale: 0.92,
          autoAlpha: 0,
          duration: 0.2,
          ease: 'power2.in',
          svgOrigin: '160 160',
        },
        0
      );
    }

    // 3. Twist-retract outgoing rim spokes completely BEFORE incoming rim locks in
    if (prevRim) {
      tl.to(
        prevRim,
        {
          scale: 0.76,
          rotation: 26,
          autoAlpha: 0,
          duration: 0.21,
          ease: 'power2.in',
          svgOrigin: '160 160',
        },
        0
      );
    }

    // 4. Crisp subtle Club Pro yellow CAD transform ring flash at the handoff
    if (showPulseRing && pulseRingRef.current) {
      tl.fromTo(
        pulseRingRef.current,
        { autoAlpha: 0, strokeWidth: 3.2 },
        { autoAlpha: 0.88, strokeWidth: 2.2, duration: 0.13, ease: 'power2.out' },
        0.16
      ).to(
        pulseRingRef.current,
        { autoAlpha: 0, strokeWidth: 1, duration: 0.22, ease: 'power2.in' },
        0.29
      );
    }

    // 5. Grow new tire tread lugs & sidewall shoulder texture outward
    if (nextTread) {
      tl.fromTo(
        nextTread,
        { scale: 0.85, autoAlpha: 0, svgOrigin: '160 160' },
        {
          scale: 1,
          autoAlpha: 1,
          duration: 0.34,
          ease: 'back.out(1.35)',
          svgOrigin: '160 160',
        },
        0.19
      );
    }
    if (nextSidewall) {
      tl.fromTo(
        nextSidewall,
        { scale: 0.92, autoAlpha: 0, svgOrigin: '160 160' },
        {
          scale: 1,
          autoAlpha: 1,
          duration: 0.32,
          ease: 'power2.out',
          svgOrigin: '160 160',
        },
        0.2
      );
    }

    // 6. Lock-in bloom of the new 2D vector rim architecture into the resized tire seat
    if (nextRim) {
      tl.fromTo(
        nextRim,
        { scale: 0.76, rotation: -26, autoAlpha: 0, svgOrigin: '160 160' },
        {
          scale: 1,
          rotation: 0,
          autoAlpha: 1,
          duration: 0.36,
          ease: 'back.out(1.25)',
          svgOrigin: '160 160',
        },
        0.2
      );
    }

    return () => {
      tl.kill();
    };
  }, [activeWheelIndex, showPulseRing]);

  const initialIdx = initialIndexRef.current;

  return (
    <div
      ref={wheelStageRef}
      className="absolute inset-0 pointer-events-none will-change-transform"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 320 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full block overflow-visible"
      >
        <Wheel2DDefs />

        {/* Morphing Outer Perimeter Tread Lugs (behind rubber casing for seamless silhouette) */}
        {WHEEL_SPECS.map((spec, idx) => (
          <g
            key={`tread-${spec.id}`}
            ref={(el) => {
              treadRefs.current[idx] = el;
            }}
          >
            <OuterTreadLugs2D index={idx} />
          </g>
        ))}

        {/* Continuously Morphing Tire Rubber Casing */}
        <circle
          ref={outerRubberRef}
          cx="160"
          cy="160"
          r={WHEEL_SPECS[initialIdx].outerR}
          fill="url(#cp2d-tire-rubber)"
        />

        {/* Morphing Molded Sidewall Shoulder Blocks & Contour Rings */}
        {WHEEL_SPECS.map((spec, idx) => (
          <g
            key={`sidewall-${spec.id}`}
            ref={(el) => {
              sidewallRefs.current[idx] = el;
            }}
          >
            <SidewallDetail2D index={idx} />
          </g>
        ))}

        {/* Continuously Morphing Inner Rim Barrel Recess */}
        <circle
          ref={rimBarrelRef}
          cx="160"
          cy="160"
          r={WHEEL_SPECS[initialIdx].rimR}
          fill="url(#cp2d-barrel)"
        />

        {/* Crisp Subtle Club Pro Yellow CAD Transform Ring Pulse */}
        <circle
          ref={pulseRingRef}
          cx="160"
          cy="160"
          r={WHEEL_SPECS[initialIdx].rimR + 1.5}
          stroke="#FFD200"
          strokeWidth="2.4"
          fill="none"
        />

        {/* 5 Distinct 2D Vector Rim & Spoke Architectures */}
        {WHEEL_SPECS.map((spec, idx) => (
          <g
            key={`rim-${spec.id}`}
            ref={(el) => {
              rimRefs.current[idx] = el;
            }}
          >
            <RimDesign2D index={idx} />
          </g>
        ))}
      </svg>
    </div>
  );
});

MorphingWheel2DCore.displayName = 'MorphingWheel2DCore';

export const WheelLoadingSvg: React.FC<WheelLoadingSvgProps> = ({
  progress,
  isHolding = false,
  isControlled = false,
  onVariantChange,
  className = '',
}) => {
  const wheelStageRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(progress);
  const isHoldingRef = useRef(isHolding);
  const rotationDegRef = useRef(0);
  const currentSpeedRef = useRef(34);

  const [holdCycleOffset, setHoldCycleOffset] = useState(0);

  progressRef.current = progress;
  isHoldingRef.current = isHolding;

  const clamped = Math.max(0, Math.min(1, progress));
  const exactActiveTicks = clamped * TOTAL_TICKS;

  // Map progress 0 -> 1 cleanly across all 5 custom 2D vector tyre & rim styles
  const baseWheelIndex = Math.min(
    WHEEL_SPECS.length - 1,
    Math.floor(clamped * WHEEL_SPECS.length)
  );
  const activeWheelIndex = (baseWheelIndex + holdCycleOffset) % WHEEL_SPECS.length;

  // Notify parent when active wheel style changes (e.g. to sync mini bar tyre rim accent)
  useEffect(() => {
    onVariantChange?.(activeWheelIndex);
  }, [activeWheelIndex, onVariantChange]);

  // Keep cycling through tyre types smoothly while holding at 92% for external 3D stream
  useEffect(() => {
    if (!isHolding || isControlled) {
      if (progress < 0.05) {
        setHoldCycleOffset(0);
      }
      return;
    }

    const timer = window.setInterval(() => {
      setHoldCycleOffset((prev) => (prev + 1) % WHEEL_SPECS.length);
    }, 2400);

    return () => window.clearInterval(timer);
  }, [isHolding, isControlled, progress]);

  // Locked 60fps GPU-composited clockwise rotation with gentle inertia via GSAP ticker
  useEffect(() => {
    let lastTime = performance.now();

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const p = Math.max(0, Math.min(1, progressRef.current));
      const holding = isHoldingRef.current;

      // Calm showroom rotation (~34-44 deg/s while loading, ~28 deg/s holding, eases smoothly to 0 at 100%)
      const targetDegPerSec = p >= 0.999 ? 0 : holding ? 28 : 34 + p * 10;
      currentSpeedRef.current += (targetDegPerSec - currentSpeedRef.current) * Math.min(1, dt * 4.5);
      rotationDegRef.current = (rotationDegRef.current + currentSpeedRef.current * dt) % 360;

      if (wheelStageRef.current) {
        wheelStageRef.current.style.transform = `rotate3d(0, 0, 1, ${rotationDegRef.current.toFixed(2)}deg)`;
      }
    };

    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
    };
  }, []);

  return (
    <div className={`relative inline-flex items-center justify-center select-none ${className}`}>
      {/* 1. STATIONARY OUTER 48-TICK RADIAL GAUGE + ZERO-COST SOFT RADIAL ELEVATION SHADOW */}
      <svg
        viewBox="0 0 320 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full block overflow-visible relative z-10 pointer-events-none"
        role="img"
        aria-label={`Loading progress ${Math.round(clamped * 100)}% — ${WHEEL_SPECS[activeWheelIndex].label}`}
      >
        <defs>
          <radialGradient id="cp2d-soft-shadow" cx="50%" cy="50%" r="50%">
            <stop offset="72%" stopColor="#111418" stopOpacity="0.14" />
            <stop offset="90%" stopColor="#111418" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#111418" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Soft stationary ground shadow under wheel (zero SVG filter CPU overhead) */}
        <circle cx="160" cy="166" r="118" fill="url(#cp2d-soft-shadow)" aria-hidden="true" />

        {/* 48-Segment Radial Progress Tick Ring */}
        <g aria-hidden="true">
          {Array.from({ length: TOTAL_TICKS }, (_, i) => {
            const angleDeg = i * (360 / TOTAL_TICKS);
            const fillFraction = Math.max(0, Math.min(1, exactActiveTicks - i));
            const isLit = fillFraction >= 0.5;
            const isLeading = fillFraction > 0 && fillFraction < 1;

            return (
              <g key={i} transform={`rotate(${angleDeg} 160 160)`}>
                {/* Base gray inactive tick */}
                <rect
                  x="157.8"
                  y="14"
                  width="4.4"
                  height="18"
                  rx="2.2"
                  fill="#E4E6EA"
                />
                {/* Active Club Pro yellow tick overlay */}
                {(isLit || isLeading) && (
                  <rect
                    x="157.8"
                    y="14"
                    width="4.4"
                    height="18"
                    rx="2.2"
                    fill="#FFD200"
                    opacity={isLit ? 1 : fillFraction}
                  />
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {/* 2. GPU-COMPOSITED SLOW-SPINNING 2D VECTOR TRANSFORMING WHEEL CORE */}
      <div className="absolute inset-0 z-20 pointer-events-none">
        <MorphingWheel2DCore
          activeWheelIndex={activeWheelIndex}
          wheelStageRef={wheelStageRef}
        />
      </div>
    </div>
  );
};

/**
 * Compact 2D vector spinning golf cart tyre icon that rolls smoothly along
 * the leading edge of the horizontal progress bar.
 */
export const MiniRollingTyreSvg: React.FC<{
  className?: string;
  rimColor?: string;
}> = ({ className = '', rimColor = '#E6E9EE' }) => {
  const miniTreads = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
  const miniSpokes = [0, 72, 144, 216, 288];

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`block ${className}`}
      aria-hidden="true"
    >
      {/* 12 bold outer tire tread lugs */}
      <g fill="#15181D">
        {miniTreads.map((angle) => (
          <rect
            key={angle}
            x="17.7"
            y="1.2"
            width="4.6"
            height="3.2"
            rx="1.2"
            transform={`rotate(${angle} 20 20)`}
          />
        ))}
      </g>

      {/* Deep rubber tire body */}
      <circle cx="20" cy="20" r="16.4" fill="#1D2127" />
      <circle cx="20" cy="20" r="14.2" stroke="#303640" strokeWidth="1.2" />

      {/* Bright 2D metallic rim lip & dark recessed barrel */}
      <circle
        cx="20"
        cy="20"
        r="11.2"
        fill={rimColor}
        style={{ transition: 'fill 360ms ease' }}
      />
      <circle cx="20" cy="20" r="9.4" fill="#171A1F" />

      {/* 5 crisp vector spokes so clockwise rolling motion is unmistakable */}
      {miniSpokes.map((angle) => (
        <rect
          key={angle}
          x="18.6"
          y="10.4"
          width="2.8"
          height="7.6"
          rx="1.1"
          fill={rimColor}
          style={{ transition: 'fill 360ms ease' }}
          transform={`rotate(${angle} 20 20)`}
        />
      ))}

      {/* Center hub with Club Pro yellow accent cap */}
      <circle
        cx="20"
        cy="20"
        r="4.1"
        fill="#15181D"
        stroke={rimColor}
        strokeWidth="1.2"
        style={{ transition: 'stroke 360ms ease' }}
      />
      <circle cx="20" cy="20" r="1.8" fill="#FFD200" />
    </svg>
  );
};

/**
 * Standalone spinning & transforming 2D vector tyres with NO outer yellow ring
 * (used for the model-switching overlay).
 */
export const SpinningWheel2DOnly: React.FC<{
  isActive?: boolean;
  cycleMs?: number;
  spinDegPerSec?: number;
  className?: string;
}> = ({
  isActive = true,
  cycleMs = 1400,
  spinDegPerSec = 38,
  className = '',
}) => {
  const wheelStageRef = useRef<HTMLDivElement>(null);
  const rotationDegRef = useRef(0);
  const isActiveRef = useRef(isActive);
  const [variantIdx, setVariantIdx] = useState(0);

  isActiveRef.current = isActive;

  // Cycle cleanly across all 5 custom 2D vector tyre & rim styles while active
  useEffect(() => {
    if (!isActive) return;
    const timer = window.setInterval(() => {
      setVariantIdx((prev) => (prev + 1) % WHEEL_SPECS.length);
    }, cycleMs);
    return () => window.clearInterval(timer);
  }, [isActive, cycleMs]);

  // Smooth GPU-composited clockwise spin via GSAP ticker
  useEffect(() => {
    let lastTime = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (isActiveRef.current) {
        rotationDegRef.current = (rotationDegRef.current + spinDegPerSec * dt) % 360;
      }

      if (wheelStageRef.current) {
        wheelStageRef.current.style.transform = `rotate3d(0, 0, 1, ${rotationDegRef.current.toFixed(2)}deg)`;
      }
    };

    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
    };
  }, [spinDegPerSec]);

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      aria-hidden="true"
    >
      {/* Subtle neutral backdrop halo so dark rubber treads read cleanly on dark overlays */}
      <div
        className="pointer-events-none absolute inset-[10%] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.05) 56%, rgba(255,255,255,0) 76%)',
        }}
      />
      <div className="relative w-full h-full scale-[1.22]">
        <MorphingWheel2DCore
          activeWheelIndex={variantIdx}
          wheelStageRef={wheelStageRef}
          showPulseRing={false}
        />
      </div>
    </div>
  );
};

export default WheelLoadingSvg;
