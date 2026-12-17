import React from 'react';

import card1Enclosures from '../assets/card-1.svg';
import card2StorageCovers from '../assets/card-2.svg';
import card3Coolers from '../assets/card-3.svg';
import card4Roofs from '../assets/card-4.svg';
import card5Seats from '../assets/card-5.svg';
import card6Wheels from '../assets/card-6.svg';

export interface RadialCardsLoadingStageProps {
  /** Normalized progress from 0 to 1 */
  progress: number;
  /** Whether progress is holding near 92% waiting for external 3D stream */
  isHolding?: boolean;
  /** Dynamic subtitle displayed below "Loading Your Build" */
  statusText: string;
  className?: string;
}

const TOTAL_TICKS = 96;

/**
 * Design stage dimensions (matching the 1018x647 reference composition).
 * Circle center is at (530, 324) with outer tick radius 228.
 */
const STAGE_W = 1060;
const STAGE_H = 648;
const CX = 530;
const CY = 324;

interface OrbitalCardItem {
  id: string;
  label: string;
  src: string;
  /** Normalized progress (0..1) at which the clockwise yellow arc reaches this card's stem */
  unlockAt: number;
  /** Card center X in 1060x648 stage coordinates */
  cardCx: number;
  /** Card center Y in 1060x648 stage coordinates */
  cardCy: number;
  /** Card width in 1060x648 stage coordinates */
  cardW: number;
  /** Initial inward offset (px) before popping outward into place */
  popFromDx: number;
  popFromDy: number;
  /** SVG path `d` for the yellow connector stem from the tick ring outward to the card */
  connectorPath: string;
}

/**
 * Ordered in clockwise pop-up sequence starting from 12 o'clock (0%):
 * 1. Top-Right    (~56°  -> 15%) : card-4.svg (Roofs)
 * 2. Middle-Right ( 90°  -> 25%) : card-5.svg (Seats)
 * 3. Bottom-Right (~124° -> 34%) : card-6.svg (Wheels)
 * 4. Bottom-Left  (~236° -> 65%) : card-3.svg (Coolers)
 * 5. Middle-Left  ( 270° -> 75%) : card-2.svg (Storage Covers)
 * 6. Top-Left     (~304° -> 84%) : card-1.svg (Enclosures)
 */
const ORBITAL_CARDS: readonly OrbitalCardItem[] = [
  {
    id: 'roofs',
    label: 'Roofs',
    src: card4Roofs,
    unlockAt: 0.15,
    cardCx: 882,
    cardCy: 126,
    cardW: 204,
    popFromDx: -26,
    popFromDy: 16,
    connectorPath: 'M 729 190 Q 747 175 766 162',
  },
  {
    id: 'seats',
    label: 'Seats',
    src: card5Seats,
    unlockAt: 0.25,
    cardCx: 916,
    cardCy: 324,
    cardW: 208,
    popFromDx: -28,
    popFromDy: 0,
    connectorPath: 'M 770 324 L 800 324',
  },
  {
    id: 'wheels',
    label: 'Wheels',
    src: card6Wheels,
    unlockAt: 0.34,
    cardCx: 878,
    cardCy: 522,
    cardW: 198,
    popFromDx: -26,
    popFromDy: -16,
    connectorPath: 'M 729 458 Q 747 473 766 486',
  },
  {
    id: 'coolers',
    label: 'Coolers',
    src: card3Coolers,
    unlockAt: 0.65,
    cardCx: 182,
    cardCy: 522,
    cardW: 198,
    popFromDx: 26,
    popFromDy: -16,
    connectorPath: 'M 331 458 Q 313 473 294 486',
  },
  {
    id: 'storage-covers',
    label: 'Storage Covers',
    src: card2StorageCovers,
    unlockAt: 0.75,
    cardCx: 144,
    cardCy: 324,
    cardW: 208,
    popFromDx: 28,
    popFromDy: 0,
    connectorPath: 'M 290 324 L 260 324',
  },
  {
    id: 'enclosures',
    label: 'Enclosures',
    src: card1Enclosures,
    unlockAt: 0.84,
    cardCx: 178,
    cardCy: 126,
    cardW: 204,
    popFromDx: 26,
    popFromDy: 16,
    connectorPath: 'M 331 190 Q 313 175 294 162',
  },
] as const;

/**
 * Crisp 2D minimalist left-facing line-art golf cart icon with Club Pro yellow canopy roof
 * (exact match to center top icon in reference mockup).
 */
const LineArtGolfCartIcon: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 88 58"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`block ${className}`}
    aria-hidden="true"
  >
    {/* Front slanted windshield (left) & rear roof strut (right) */}
    <path
      d="M 27 12.5 L 22.5 31"
      stroke="#1D2025"
      strokeWidth="2.3"
      strokeLinecap="round"
    />
    <path
      d="M 64 12.5 L 67 34"
      stroke="#1D2025"
      strokeWidth="2.3"
      strokeLinecap="round"
    />

    {/* Left-facing body contour: front nose arch -> floor -> seat step -> rear deck arch */}
    <path
      d="M 15.5 43 C 15.5 38.5 17.5 35.5 21 34 L 22.5 31 L 22.5 38.5 L 44 38.5 L 44 34 L 63 34 C 68.5 34 72.5 36.8 72.5 43"
      stroke="#1D2025"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Horizontal seat bench cushion line */}
    <path
      d="M 44 30.5 L 65.5 30.5"
      stroke="#1D2025"
      strokeWidth="2.2"
      strokeLinecap="round"
    />

    {/* Undercarriage chassis line between wheels */}
    <line
      x1="31.5"
      y1="45"
      x2="56.5"
      y2="45"
      stroke="#1D2025"
      strokeWidth="2.4"
      strokeLinecap="round"
    />

    {/* Front-left wheel (outer tire + inner hub) */}
    <circle cx="23.5" cy="45" r="7.8" fill="#FFFFFF" stroke="#1D2025" strokeWidth="2.3" />
    <circle cx="23.5" cy="45" r="3.9" stroke="#1D2025" strokeWidth="1.7" />

    {/* Rear-right wheel (outer tire + inner hub) */}
    <circle cx="64.5" cy="45" r="7.8" fill="#FFFFFF" stroke="#1D2025" strokeWidth="2.3" />
    <circle cx="64.5" cy="45" r="3.9" stroke="#1D2025" strokeWidth="1.7" />

    {/* Signature Club Pro Yellow slightly-cambered roof canopy */}
    <path
      d="M 23.5 12.2 Q 45.5 9.8 67.5 12.2"
      stroke="#FFD200"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
  </svg>
);

export const RadialCardsLoadingStage: React.FC<RadialCardsLoadingStageProps> = ({
  progress,
  statusText,
  className = '',
}) => {
  const clamped = Math.max(0, Math.min(1, progress));
  const pct = Math.round(clamped * 100);
  const exactActiveTicks = clamped * TOTAL_TICKS;

  return (
    <div className={`relative w-full flex flex-col items-center justify-center select-none ${className}`}>
      {/* =====================================================================
          DESKTOP & TABLET ORBITAL STAGE (1060x648 aspect-locked fluid stage)
          ===================================================================== */}
      <div
        className="hidden md:block relative mx-auto"
        style={{
          width: 'min(1080px, 95vw, calc((100dvh - 124px) * 1.6358))',
          aspectRatio: `${STAGE_W} / ${STAGE_H}`,
        }}
      >
        {/* 1. SVG Layer: 96-Tick Radial Progress Circle + 6 Animated Yellow Connector Stems */}
        <svg
          viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute inset-0 w-full h-full block overflow-visible pointer-events-none"
          role="img"
          aria-label={`Loading progress ${pct}%`}
        >
          {/* 96-Segment Radial Progress Circle (clockwise from 12 o'clock) */}
          <g aria-hidden="true">
            {Array.from({ length: TOTAL_TICKS }, (_, i) => {
              const angleDeg = i * (360 / TOTAL_TICKS);
              const fillFraction = Math.max(0, Math.min(1, exactActiveTicks - i));
              const isLit = fillFraction >= 0.5;
              const isLeading = fillFraction > 0 && fillFraction < 1;

              return (
                <g key={i} transform={`rotate(${angleDeg} ${CX} ${CY})`}>
                  {/* Inactive cool light-gray tick */}
                  <rect
                    x={CX - 2.35}
                    y={CY - 228}
                    width="4.7"
                    height="18.5"
                    rx="1.8"
                    fill="#DFDFE3"
                  />
                  {/* Active Club Pro yellow tick */}
                  {(isLit || isLeading) && (
                    <rect
                      x={CX - 2.35}
                      y={CY - 228}
                      width="4.7"
                      height="18.5"
                      rx="1.8"
                      fill="#FFD200"
                      opacity={isLit ? 1 : fillFraction}
                    />
                  )}
                </g>
              );
            })}
          </g>

          {/* 6 Radial Yellow Connector Stems (draw outward as progress reaches each card) */}
          <g aria-hidden="true">
            {ORBITAL_CARDS.map((card) => {
              const isUnlocked = clamped >= card.unlockAt;
              return (
                <path
                  key={`stem-${card.id}`}
                  d={card.connectorPath}
                  stroke="#FFD200"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray={1}
                  strokeDashoffset={isUnlocked ? 0 : 1}
                  style={{
                    opacity: isUnlocked ? 1 : 0,
                    transition: isUnlocked
                      ? 'stroke-dashoffset 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease-out'
                      : 'stroke-dashoffset 180ms ease-in, opacity 150ms ease-in',
                  }}
                />
              );
            })}
          </g>
        </svg>

        {/* 2. Center Interior Stack (Golf Cart Icon + 3D CONFIGURATOR + % + Loading Your Build + Subtitle) */}
        <div
          className="absolute flex flex-col items-center justify-center text-center px-4 pointer-events-none"
          style={{
            left: `${((CX - 185) / STAGE_W) * 100}%`,
            top: `${((CY - 175) / STAGE_H) * 100}%`,
            width: `${(370 / STAGE_W) * 100}%`,
            height: `${(350 / STAGE_H) * 100}%`,
          }}
        >
          <LineArtGolfCartIcon className="w-[62px] lg:w-[74px] h-auto mb-2.5 lg:mb-3" />

          <span className="text-[10.5px] lg:text-[12.5px] font-medium uppercase tracking-[0.28em] text-[#22252A] leading-none">
            3D CONFIGURATOR
          </span>

          <div
            id="loading-percentage"
            className="mt-2 lg:mt-2.5 text-[52px] lg:text-[68px] xl:text-[74px] font-semibold text-[#23262B] tracking-[-0.025em] tabular-nums leading-[1.02]"
          >
            {pct}%
          </div>

          <h2 className="mt-1.5 lg:mt-2 text-[18px] lg:text-[23px] font-bold text-[#1F2227] tracking-[-0.01em] leading-snug">
            Loading Your Build
          </h2>

          <div className="mt-1.5 lg:mt-2 min-h-[38px] max-w-[270px] flex items-start justify-center">
            <p
              key={statusText}
              className="text-[12px] lg:text-[14px] text-[#3F444D] font-normal leading-[1.45] animate-[cpStatusIn_360ms_cubic-bezier(0.22,1,0.36,1)_both]"
            >
              {statusText}
            </p>
          </div>
        </div>

        {/* 3. 6 Surrounding Pop-Up Feature Cards (pre-mounted in DOM for instant zero-hitch GPU reveal) */}
        {ORBITAL_CARDS.map((card) => {
          const isUnlocked = clamped >= card.unlockAt;
          const leftPct = ((card.cardCx - card.cardW / 2) / STAGE_W) * 100;
          const widthPct = (card.cardW / STAGE_W) * 100;
          const topPct = (card.cardCy / STAGE_H) * 100;

          return (
            <div
              key={card.id}
              data-card-id={card.id}
              data-unlocked={isUnlocked ? 'true' : 'false'}
              className="absolute pointer-events-none will-change-[transform,opacity]"
              style={{
                left: `${leftPct.toFixed(3)}%`,
                top: `${topPct.toFixed(3)}%`,
                width: `${widthPct.toFixed(3)}%`,
                opacity: isUnlocked ? 1 : 0,
                transform: isUnlocked
                  ? 'translate3d(0px, -50%, 0) scale(1)'
                  : `translate3d(${card.popFromDx}px, calc(-50% + ${card.popFromDy}px), 0) scale(0.74)`,
                transition: isUnlocked
                  ? 'opacity 320ms ease-out 70ms, transform 520ms cubic-bezier(0.34, 1.48, 0.64, 1) 70ms'
                  : 'opacity 180ms ease-in, transform 200ms ease-in',
              }}
            >
              <img
                src={card.src}
                alt={card.label}
                loading="eager"
                decoding="async"
                draggable={false}
                className="w-full h-auto block drop-shadow-[0_10px_24px_rgba(17,20,24,0.055)]"
              />
            </div>
          );
        })}
      </div>

      {/* =====================================================================
          MOBILE RESPONSIVE STAGE (< 768px): Center 96-Tick Circle + 3x2 Pop-Up Grid
          ===================================================================== */}
      <div className="flex md:hidden flex-col items-center w-full max-w-[400px] mx-auto px-3">
        {/* Compact Mobile 96-Tick Progress Circle */}
        <div className="relative w-[248px] h-[248px] sm:w-[276px] sm:h-[276px] flex items-center justify-center">
          <svg
            viewBox="0 0 320 320"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="absolute inset-0 w-full h-full block"
            role="img"
            aria-label={`Loading progress ${pct}%`}
          >
            {Array.from({ length: TOTAL_TICKS }, (_, i) => {
              const angleDeg = i * (360 / TOTAL_TICKS);
              const fillFraction = Math.max(0, Math.min(1, exactActiveTicks - i));
              const isLit = fillFraction >= 0.5;
              const isLeading = fillFraction > 0 && fillFraction < 1;

              return (
                <g key={i} transform={`rotate(${angleDeg} 160 160)`}>
                  <rect x="158.2" y="10" width="3.6" height="14" rx="1.4" fill="#DFDFE3" />
                  {(isLit || isLeading) && (
                    <rect
                      x="158.2"
                      y="10"
                      width="3.6"
                      height="14"
                      rx="1.4"
                      fill="#FFD200"
                      opacity={isLit ? 1 : fillFraction}
                    />
                  )}
                </g>
              );
            })}
          </svg>

          <div className="relative z-10 flex flex-col items-center justify-center text-center px-6">
            <LineArtGolfCartIcon className="w-[48px] h-auto mb-1.5" />
            <span className="text-[9px] font-medium uppercase tracking-[0.24em] text-[#22252A]">
              3D CONFIGURATOR
            </span>
            <div className="mt-1 text-[38px] sm:text-[42px] font-semibold text-[#23262B] tabular-nums leading-none">
              {pct}%
            </div>
            <h2 className="mt-1 text-[14.5px] font-bold text-[#1F2227] leading-tight">
              Loading Your Build
            </h2>
            <p className="mt-1 text-[11px] text-[#3F444D] leading-snug max-w-[185px]">
              {statusText}
            </p>
          </div>
        </div>

        {/* 6 Sequential Pop-Up Cards Below Circle on Mobile */}
        <div className="grid grid-cols-3 gap-2.5 w-full mt-4">
          {ORBITAL_CARDS.map((card) => {
            const isUnlocked = clamped >= card.unlockAt;
            return (
              <div
                key={`mob-${card.id}`}
                data-mobile-card-id={card.id}
                className="will-change-[transform,opacity]"
                style={{
                  opacity: isUnlocked ? 1 : 0,
                  transform: isUnlocked
                    ? 'translate3d(0, 0, 0) scale(1)'
                    : 'translate3d(0, 10px, 0) scale(0.78)',
                  transition: isUnlocked
                    ? 'opacity 300ms ease-out, transform 480ms cubic-bezier(0.34, 1.48, 0.64, 1)'
                    : 'opacity 160ms ease-in, transform 180ms ease-in',
                }}
              >
                <img
                  src={card.src}
                  alt={card.label}
                  loading="eager"
                  decoding="async"
                  draggable={false}
                  className="w-full h-auto block drop-shadow-[0_6px_14px_rgba(17,20,24,0.05)]"
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default RadialCardsLoadingStage;
