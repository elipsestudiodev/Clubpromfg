import React, { useState } from 'react';
// import Header from './Header';
import ClubProLogo from './ClubProLogo';
import LoadingProgressSvg from './LoadingProgressSvg.old';

export interface ExperienceLoadingScreenProps {
  onComplete?: () => void;
  duration?: number;
  isOverlay?: boolean;
  allowSkip?: boolean;
  loop?: boolean;
  controlledProgress?: number;
  waitForStreamReady?: boolean;
  isStreamReady?: boolean;
}

export const ExperienceLoadingScreen: React.FC<ExperienceLoadingScreenProps> = ({
  onComplete,
  duration = 13,
  isOverlay = true,
  loop = false,
  controlledProgress,
  waitForStreamReady = false,
  isStreamReady = false,
}) => {
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [isUnmounted, setIsUnmounted] = useState(false);

  const handleAnimationComplete = () => {
    if (loop) return;
    setTimeout(() => {
      setIsFadingOut(true);
      setTimeout(() => {
        setIsUnmounted(true);
        if (onComplete) onComplete();
      }, 450);
    }, 280);
  };

  if (isUnmounted) return null;

  return (
    <div
      className={`${
        isOverlay ? 'fixed inset-0 z-[99999]' : 'relative min-h-full h-full w-full'
      } bg-white flex flex-col justify-between overflow-hidden select-none transition-opacity duration-500 ease-out ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* 1. Top Club Pro Header */}
      <div className="w-full shrink-0 relative z-20">
        {/* <div className="hidden md:block relative">
          <Header />
        </div> */}

        <div className="md:hidden w-full bg-white shadow-[0_4px_16px_rgba(17,20,24,0.04)]">
          <div className="w-full bg-[#FFD200] text-[#111418] text-center py-1 px-3">
            <span className="font-condensed text-[10px] font-bold uppercase tracking-[0.06em]">
              THE MOST TRUSTED GOLF CART ACCESSORIES SINCE 1989
            </span>
          </div>
          <div className="w-full h-[56px] px-4 flex items-center justify-between">
            <ClubProLogo className="h-9 w-auto" />
            <span className="text-[10.5px] font-semibold tracking-[0.22em] text-[#5B6270] uppercase">
              3D CONFIGURATOR
            </span>
          </div>
        </div>
      </div>

      {/* Soft white fade at the bottom so the progress bar and copy stay readable over the scene */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] z-[5] bg-gradient-to-t from-white via-white/90 to-transparent"
        aria-hidden="true"
      />

      {/* 2. Full-screen stroke scene behind the UI (positioned against this screen's root) */}
      <div className="w-full flex-1 min-h-0 flex flex-col items-center justify-between px-4 sm:px-8 md:px-12 max-w-5xl mx-auto pt-4 sm:pt-6 pb-6 sm:pb-8">
        {/* Eyebrow */}
        <div className="relative z-10 flex items-center justify-center gap-3 shrink-0 rounded-full bg-white/85 px-4 py-1.5">
          <span className="w-8 sm:w-12 h-[1.5px] bg-[#FFD200] rounded-full" aria-hidden="true" />
          <p className="text-[11px] sm:text-xs md:text-[13px] font-bold tracking-[0.26em] text-[#111418] uppercase text-center leading-none">
            PREPARING YOUR EXPERIENCE
          </p>
          <span className="w-8 sm:w-12 h-[1.5px] bg-[#FFD200] rounded-full" aria-hidden="true" />
        </div>

        {/* Progress bar (the scene itself renders as the full-screen background) */}
        <div className="w-full flex flex-col items-center justify-end flex-1 min-h-0">
          <LoadingProgressSvg
            sceneVariant="background"
            progress={controlledProgress}
            duration={duration}
            autoPlay={controlledProgress === undefined}
            loop={loop}
            waitForExternalReady={waitForStreamReady}
            isExternalReady={isStreamReady}
            onComplete={handleAnimationComplete}
            className="w-full"
          />
        </div>

        {/* Bottom Headline & Subtitle */}
        <div className="relative z-10 mt-3 sm:mt-4 text-center px-4 shrink-0">
          <h2 className="text-base sm:text-xl md:text-[24px] lg:text-[26px] font-bold text-[#111418] tracking-tight leading-snug">
            Personalize your cart to suit your preferences.
          </h2>
          <p className="text-xs sm:text-sm text-[#6c727f] mt-1 font-normal tracking-wide">
            A few moments until your perfect ride.
          </p>
        </div>
      </div>
    </div>
  );
};

export default ExperienceLoadingScreen;
