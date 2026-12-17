import React, { useState } from 'react';
// import Header from './Header';  
import ClubProLogo from './ClubProLogo';
import LoadingProgressSvg from './LoadingProgressSvg';

export interface ExperienceLoadingScreenProps {
  onComplete?: () => void;
  duration?: number;
  isOverlay?: boolean;
  allowSkip?: boolean;
  loop?: boolean;
  controlledProgress?: number;
  waitForStreamReady?: boolean;
  isStreamReady?: boolean;
  error?: { message: string; code?: string } | null;
  onRetry?: () => void;
  onContinuePreview?: () => void;
}

export const ExperienceLoadingScreen: React.FC<ExperienceLoadingScreenProps> = ({
  onComplete,
  duration = 13,
  isOverlay = true,
  loop = false,
  controlledProgress,
  waitForStreamReady = false,
  isStreamReady = false,
  error = null,
  onRetry,
  onContinuePreview,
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
    }, 260);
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

      {/* 2. Clean Studio White Canvas with Subtle Cool-Gray Architectural Corner Accents */}
      <div className="relative flex-1 min-h-0 w-full flex flex-col items-center justify-center overflow-hidden">
        <div
          className="pointer-events-none absolute -top-[18%] -right-[12%] w-[42vw] max-w-[520px] aspect-square rounded-full opacity-80"
          style={{
            background:
              'radial-gradient(circle at 65% 35%, rgba(235, 237, 241, 0.85) 0%, rgba(244, 245, 247, 0.35) 52%, rgba(255, 255, 255, 0) 74%)',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-[20%] -right-[10%] w-[44vw] max-w-[560px] aspect-square rounded-full opacity-85"
          style={{
            background:
              'radial-gradient(circle at 68% 68%, rgba(233, 235, 240, 0.9) 0%, rgba(244, 245, 247, 0.4) 50%, rgba(255, 255, 255, 0) 74%)',
          }}
          aria-hidden="true"
        />

        {/* 3. Main Centered Radial Circle + Sequential Pop-Up Cards Stage OR Stream Error State */}
        <div className="relative z-10 w-full max-w-[1160px] mx-auto px-3 sm:px-6 py-2 flex flex-col items-center justify-center">
          {error ? (
            <div
              role="alert"
              className="w-full max-w-md rounded-2xl border border-black/10 bg-white p-6 sm:p-8 text-center shadow-[0_20px_60px_rgba(17,20,24,0.08)]"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#5B6270]">
                3D STREAMING SESSION
              </p>
              <h2 className="mt-2 text-xl sm:text-2xl font-bold text-[#111418]">
                Unable to Start 3D Studio
              </h2>
              <p className="mt-2 text-sm text-[#5B6270] break-words">{error.message}</p>
              <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-[#FFD200] hover:bg-[#F2C400] active:bg-[#E0B400] text-[#111418] text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    Retry Session
                  </button>
                )}
                {onContinuePreview && (
                  <button
                    type="button"
                    onClick={onContinuePreview}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-full border border-black/15 hover:border-black/30 text-[#111418] text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    Use 2D Preview
                  </button>
                )}
              </div>
            </div>
          ) : (
            <LoadingProgressSvg
              progress={controlledProgress}
              duration={duration}
              autoPlay={controlledProgress === undefined}
              loop={loop}
              waitForExternalReady={waitForStreamReady}
              isExternalReady={isStreamReady}
              onComplete={handleAnimationComplete}
              className="w-full"
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default ExperienceLoadingScreen;
