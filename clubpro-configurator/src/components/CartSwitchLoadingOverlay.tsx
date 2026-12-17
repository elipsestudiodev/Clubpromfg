import React, { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { SpinningWheel2DOnly } from './WheelLoadingSvg';

export interface CartSwitchLoadingOverlayProps {
  isLoading: boolean;
  cartName: string;
}

const buildEnterPath = (edgeX: number, controlX: number): string =>
  `M 0 0 L ${edgeX.toFixed(2)} 0 Q ${controlX.toFixed(2)} 50 ${edgeX.toFixed(2)} 100 L 0 100 Z`;

const buildExitPath = (leftEdgeX: number, controlX: number): string =>
  `M 100 0 L 100 100 L ${leftEdgeX.toFixed(2)} 100 Q ${controlX.toFixed(2)} 50 ${leftEdgeX.toFixed(2)} 0 Z`;

const buildRimStrokePath = (edgeX: number, controlX: number): string =>
  `M ${edgeX.toFixed(2)} 0 Q ${controlX.toFixed(2)} 50 ${edgeX.toFixed(2)} 100`;

export const CartSwitchLoadingOverlay: React.FC<CartSwitchLoadingOverlayProps> = ({
  isLoading,
  cartName,
}) => {
  const [isMounted, setIsMounted] = useState(isLoading);
  const [prevLoading, setPrevLoading] = useState(isLoading);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const leadWavePathRef = useRef<SVGPathElement | null>(null);
  const mainCurtainPathRef = useRef<SVGPathElement | null>(null);
  const accentArcPathRef = useRef<SVGPathElement | null>(null);
  const centerWheelLayerRef = useRef<HTMLDivElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  const displayCartName = cartName.trim() || 'Golf Cart';

  if (isLoading !== prevLoading) {
    setPrevLoading(isLoading);
    if (isLoading && !isMounted) {
      setIsMounted(true);
    }
  }

  useLayoutEffect(() => {
    if (!isMounted) return;

    timelineRef.current?.kill();

    const rootEl = rootRef.current;
    const leadWave = leadWavePathRef.current;
    const mainCurtain = mainCurtainPathRef.current;
    const accentArc = accentArcPathRef.current;
    const centerWheel = centerWheelLayerRef.current;
    const textLayer = textLayerRef.current;

    if (!rootEl || !leadWave || !mainCurtain || !accentArc) return;

    if (isLoading) {
      const curveState = { p: 0 };

      const applyEnterFrame = () => {
        const p = curveState.p;
        const bulge = Math.sin(Math.PI * p);

        const mainEdgeX = p * 100;
        const mainCtrlX = mainEdgeX + 54 * bulge;

        const leadEdgeX = Math.min(100, mainEdgeX + 7 * bulge);
        const leadCtrlX = leadEdgeX + 68 * bulge;

        mainCurtain.setAttribute('d', buildEnterPath(mainEdgeX, mainCtrlX));
        mainCurtain.style.opacity = '1';

        leadWave.setAttribute('d', buildEnterPath(leadEdgeX, leadCtrlX));
        leadWave.style.opacity = `${Math.min(1, bulge * 1.4)}`;

        accentArc.setAttribute('d', buildRimStrokePath(mainEdgeX, mainCtrlX));
        accentArc.style.opacity = `${(bulge * 0.85).toFixed(3)}`;
      };

      applyEnterFrame();

      gsap.set(rootEl, { opacity: 1 });
      gsap.set(centerWheel, { x: -72, scale: 0.9, opacity: 0 });
      gsap.set(textLayer, { x: -44, opacity: 0 });

      const tl = gsap.timeline();
      tl.to(curveState, { p: 1, duration: 0.9, ease: 'power3.inOut', onUpdate: applyEnterFrame }, 0)
        .to(centerWheel, { x: 0, scale: 1, opacity: 1, duration: 0.72, ease: 'power3.out' }, 0.3)
        .to(textLayer, { x: 0, opacity: 1, duration: 0.6, ease: 'power3.out' }, 0.4);

      timelineRef.current = tl;
    } else {
      const curveState = { p: 0 };

      const applyExitFrame = () => {
        const p = curveState.p;
        const bulge = Math.sin(Math.PI * p);

        const mainEdgeX = p * 100;
        const mainCtrlX = mainEdgeX - 48 * bulge;

        const trailEdgeX = Math.max(0, mainEdgeX - 6 * bulge);
        const trailCtrlX = trailEdgeX - 62 * bulge;

        mainCurtain.setAttribute('d', buildExitPath(mainEdgeX, mainCtrlX));
        leadWave.setAttribute('d', buildExitPath(trailEdgeX, trailCtrlX));
        leadWave.style.opacity = `${Math.min(0.85, bulge * 1.3)}`;

        accentArc.setAttribute('d', buildRimStrokePath(mainEdgeX, mainCtrlX));
        accentArc.style.opacity = `${(bulge * 0.85).toFixed(3)}`;
      };

      const tl = gsap.timeline({
        onComplete: () => {
          setIsMounted(false);
        },
      });

      tl.to(textLayer, { x: 40, opacity: 0, duration: 0.28, ease: 'power2.in' }, 0)
        .to(centerWheel, { x: 64, scale: 0.92, opacity: 0, duration: 0.32, ease: 'power2.in' }, 0.04)
        .to(
          curveState,
          { p: 1, duration: 0.72, ease: 'power3.inOut', onUpdate: applyExitFrame },
          0.12
        );

      timelineRef.current = tl;
    }

    return () => {
      timelineRef.current?.kill();
    };
  }, [isLoading, isMounted]);

  if (!isMounted) return null;

  return (
    <div
      ref={rootRef}
      role="status"
      aria-live="polite"
      aria-label={`Switching to ${displayCartName}`}
      className="absolute inset-0 z-30 flex flex-col items-center justify-center overflow-hidden select-none pointer-events-auto"
    >
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="clubproCurtainGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1A1D22" />
            <stop offset="55%" stopColor="#111418" />
            <stop offset="100%" stopColor="#0A0C0F" />
          </linearGradient>
        </defs>
        <path ref={leadWavePathRef} fill="#FFD000" fillOpacity="0.22" />
        <path ref={mainCurtainPathRef} fill="url(#clubproCurtainGrad)" />
        <path
          ref={accentArcPathRef}
          fill="none"
          stroke="#FFD000"
          strokeWidth="0.9"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* Center 2D Spinning & Transforming Tyres Only (No Yellow Ring) */}
      <div className="relative z-10 flex flex-col items-center text-center px-6">
        <div
          ref={centerWheelLayerRef}
          className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center mb-4"
        >
          <SpinningWheel2DOnly
            isActive={isLoading}
            cycleMs={1400}
            spinDegPerSec={38}
            className="w-full h-full"
          />
        </div>

        <div ref={textLayerRef} className="space-y-1">
          <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#FFD000]/90">
            SWITCHING MODEL
          </p>
          <h3 className="text-[15px] sm:text-[16px] font-medium text-white/95 tracking-normal">
            {displayCartName}
          </h3>
        </div>
      </div>
    </div>
  );
};

export default CartSwitchLoadingOverlay;
