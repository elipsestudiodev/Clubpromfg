import React, { useMemo, useState } from 'react';
import { ArrowLeft /* , Box */ } from 'lucide-react';
import cart01 from '../assets/cart01.webp';
import iframeDummyImg from '../assets/iframeDummyImg.webp';
import golfCourseBg from '../assets/golf-course-bg.jpg';
import { DEFAULT_ENCLOSURE_IMG, ENCLOSURE_IMAGE_MAP } from '../data/customizerConfig';
import type { CartColorConfig, CartEnclosureConfig } from '../data';
import { extractStreamPixelAppId } from '../utils/pixelStreaming';
import StreamPixelPlayer from './StreamPixelPlayer';
import CartSwitchLoadingOverlay from './CartSwitchLoadingOverlay';

export interface CustomizerViewportProps {
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  useIframe: boolean;
  iframeUrl: string;
  iframeReloadKey?: number;
  cartImage?: string;
  brandName: string;
  selectedOption: 'studio' | 'environment';
  onEnvToggle?: (isEnvironment: boolean) => void;
  showFoldToggle?: boolean;
  isFolded?: boolean;
  onFoldToggle?: (folded: boolean) => void;
  showCoverToggle?: boolean;
  isCartCoverVisible?: boolean;
  onCoverVisibilityToggle?: (covered: boolean) => void;
  selectedColor: CartColorConfig;
  selectedEnclosure: CartEnclosureConfig | null;
  isStudioLightingOn: boolean;
  isSwitchingCart?: boolean;
  switchingToTitle?: string;
  onBackToBrands?: () => void;
}

const EnclosureFoldIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="3" y="4" width="18" height="5" rx="2.5" />
    <line x1="7.5" y1="4.5" x2="7.5" y2="8.5" />
    <line x1="16.5" y1="4.5" x2="16.5" y2="8.5" />
    <path d="M12 20V12.5" />
    <path d="M8.5 15.5L12 12l3.5 3.5" />
  </svg>
);

const EnclosureUnfoldIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <line x1="3" y1="4.5" x2="21" y2="4.5" />
    <path d="M5 4.5v13.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V4.5" />
    <path d="M12 8.5V16" />
    <path d="M8.8 13L12 16.2 15.2 13" />
  </svg>
);

const CoveredIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M8.5 5H18a2 2 0 0 1 2 2v9.5H3.5v-3.2c0-1 .7-1.8 1.6-2l1.6-.4L8.5 5z" />
    <path d="M11.5 8v6" strokeOpacity="0.65" />
    <path d="M15.8 8v6" strokeOpacity="0.65" />
    <path d="M5.6 16.5a2.1 2.1 0 0 0 4.2 0" />
    <path d="M14.2 16.5a2.1 2.1 0 0 0 4.2 0" />
  </svg>
);

const UncoveredIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M4.8 8.8L12 5l7.2 3.8L12 12.6 4.8 8.8z" />
    <path d="M4.8 12.6L12 16.4l7.2-3.8" />
    <path d="M4.8 16.4L12 20.2l7.2-3.8" />
    <path d="M19.2 8.8c1.1.6 1.1 3.2 0 3.8" />
    <path d="M4.8 12.6c-1.1.6-1.1 3.2 0 3.8" />
  </svg>
);

/*
const GolfCourseMiniIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg
    viewBox="3 2 16 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M9.5 3.5v14" />
    <path d="M9.5 4l8 3-8 3" fill="currentColor" fillOpacity="0.18" />
    <ellipse cx="9.5" cy="18.8" rx="5.2" ry="1.9" />
  </svg>
);
*/

export const CustomizerViewport: React.FC<CustomizerViewportProps> = ({
  iframeRef,
  useIframe,
  iframeUrl,
  iframeReloadKey = 0,
  cartImage,
  brandName,
  selectedOption,
  onEnvToggle: _onEnvToggle,
  showFoldToggle = false,
  isFolded = false,
  onFoldToggle,
  showCoverToggle = false,
  isCartCoverVisible = true,
  onCoverVisibilityToggle,
  selectedColor,
  selectedEnclosure,
  isStudioLightingOn,
  isSwitchingCart = false,
  switchingToTitle,
  onBackToBrands,
}) => {
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const streamPixelAppId = useMemo(() => extractStreamPixelAppId(iframeUrl), [iframeUrl]);
  const shouldUseSdk = Boolean(streamPixelAppId) && fallbackUrl !== iframeUrl;
  void _onEnvToggle;

  /*
  const isStudio = selectedOption === 'studio';
  const studioBtnRef = useRef<HTMLButtonElement | null>(null);
  const courseBtnRef = useRef<HTMLButtonElement | null>(null);
  const togglePillRef = useRef<HTMLSpanElement | null>(null);
  const hasMeasuredPillRef = useRef(false);

  useLayoutEffect(() => {
    const syncPill = (animate: boolean) => {
      const pill = togglePillRef.current;
      const activeBtn = selectedOption === 'studio' ? studioBtnRef.current : courseBtnRef.current;
      if (!pill || !activeBtn) return;

      if (!animate) {
        pill.style.transition = 'none';
      } else {
        pill.style.transition =
          'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), width 300ms cubic-bezier(0.22, 1, 0.36, 1)';
      }

      pill.style.width = `${activeBtn.offsetWidth}px`;
      pill.style.transform = `translate3d(${activeBtn.offsetLeft}px, 0, 0)`;
      pill.style.opacity = '1';

      if (!animate) {
        void pill.offsetWidth;
        pill.style.transition =
          'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), width 300ms cubic-bezier(0.22, 1, 0.36, 1)';
      }
    };

    syncPill(hasMeasuredPillRef.current);
    hasMeasuredPillRef.current = true;

    const handleResize = () => syncPill(false);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [selectedOption]);
  */

  return (
    <div
      className="relative w-full h-full flex-1 overflow-hidden"
      style={{
        background: 'linear-gradient(180deg, #E8EAEE 0%, #F4F5F7 52%, #E2E5EA 100%)',
      }}
    >
      {/* 3D Viewport with StreamPixel SDK / Iframe Fallback OR High-Res Studio Asset */}
      <div className="absolute inset-0 w-full h-full overflow-hidden">
        {useIframe && iframeUrl ? (
          shouldUseSdk && streamPixelAppId ? (
            <StreamPixelPlayer
              key={`${streamPixelAppId}-${iframeReloadKey}`}
              appId={streamPixelAppId}
              onFallbackToIframe={() => setFallbackUrl(iframeUrl)}
            />
          ) : (
            <iframe
              key={`${iframeUrl}-${iframeReloadKey}`}
              ref={iframeRef}
              src={iframeUrl}
              title={`${brandName} 3D StreamPixel Configurator`}
              className="w-full h-full border-0 select-none"
              allow="autoplay; fullscreen; microphone; camera; xr-spatial-tracking"
              allowFullScreen
            />
          )
        ) : (
          <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
            {selectedOption === 'studio' ? (
              <div className="relative w-full h-full flex items-center justify-center p-6 md:p-12">
                <div className="absolute bottom-[16%] w-[56%] max-w-[520px] h-10 rounded-[50%] blur-2xl bg-black/22 pointer-events-none" />
                <img
                  src={
                    selectedEnclosure
                      ? selectedEnclosure.imageUrl ||
                        ENCLOSURE_IMAGE_MAP[selectedEnclosure.imageKey || ''] ||
                        ENCLOSURE_IMAGE_MAP[selectedEnclosure.unrealId || selectedEnclosure.id] ||
                        DEFAULT_ENCLOSURE_IMG
                      : cartImage || iframeDummyImg || cart01
                  }
                  alt={`${brandName} Studio View`}
                  className={`relative max-w-[82%] max-h-[78%] object-contain select-none pointer-events-none transition-all duration-300 ${
                    selectedEnclosure
                      ? 'mix-blend-multiply'
                      : 'drop-shadow-[0_24px_38px_rgba(17,20,24,0.18)]'
                  }`}
                  style={{
                    filter: `${selectedColor.cartTintFilter || 'none'} ${
                      isStudioLightingOn ? 'brightness(1)' : 'brightness(0.75)'
                    }`,
                  }}
                />
              </div>
            ) : (
              <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
                <img
                  src={golfCourseBg}
                  alt="Golf Course Fairway Background"
                  className="absolute inset-0 w-full h-full object-cover object-center filter brightness-[0.98]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15 pointer-events-none" />
                <div className="relative z-10 w-full max-w-[820px] px-4 pb-6 md:pb-12 flex flex-col items-center justify-center">
                  <div className="relative w-full flex items-center justify-center">
                    <div className="absolute bottom-7 w-[70%] h-8 rounded-[50%] blur-xl bg-black/55 pointer-events-none" />
                    <img
                      src={
                        selectedEnclosure
                          ? selectedEnclosure.imageUrl ||
                            ENCLOSURE_IMAGE_MAP[selectedEnclosure.imageKey || ''] ||
                            ENCLOSURE_IMAGE_MAP[selectedEnclosure.unrealId || selectedEnclosure.id] ||
                            DEFAULT_ENCLOSURE_IMG
                          : cartImage || cart01
                      }
                      alt={`${brandName} ${selectedEnclosure ? selectedEnclosure.name : 'Cart'}`}
                      className="relative w-full max-h-[440px] object-contain drop-shadow-2xl transition-all duration-300"
                      style={{
                        filter: selectedColor.cartTintFilter || 'none',
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Viewport-Only Loading Overlay while switching cart models in StreamPixel */}
      <CartSwitchLoadingOverlay
        isLoading={isSwitchingCart}
        cartName={switchingToTitle || brandName}
      />

      {/* Mobile Top Overlay: Back to Brands, Studio/Course & Fold/Unfold Toggles */}
      <div className="flex md:hidden absolute top-3 left-3 right-3 z-20 items-start justify-between gap-2 pointer-events-none">
        {onBackToBrands ? (
          <button
            type="button"
            id="btn-mobile-back"
            onClick={onBackToBrands}
            className="flex pointer-events-auto group items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#e5e7eb] bg-white/95 hover:border-[#FFD000] text-[#111418] text-xs font-semibold shadow-[0_4px_14px_rgba(0,0,0,0.12)] backdrop-blur-xs transition-all cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[2.3]" />
            <span>Brands</span>
          </button>
        ) : (
          <div />
        )}

        <div className="flex flex-col items-end gap-2 pointer-events-none">
          {/* Studio / Golf Course Toggle hidden per user request (GolfCourse sent by default)
          {onEnvToggle && (
            <div
              id="tour-env-toggle-mobile"
              className="relative flex pointer-events-auto items-center gap-1 bg-[#111418]/90 backdrop-blur-md border border-white/12 rounded-full p-1 shadow-[0_6px_20px_rgba(0,0,0,0.2)] select-none"
              role="group"
              aria-label="Toggle Environment"
            >
              <span
                ref={togglePillRef}
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-1 bottom-1 rounded-full bg-[#FFD000] shadow-xs opacity-0 will-change-transform"
              />

              <button
                ref={studioBtnRef}
                type="button"
                onClick={() => onEnvToggle(false)}
                aria-pressed={selectedOption === 'studio'}
                className={`relative z-10 inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider cursor-pointer transition-colors duration-200 whitespace-nowrap ${
                  selectedOption === 'studio'
                    ? 'text-[#111418]'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                <Box className="w-3 h-3 shrink-0" strokeWidth={2.2} />
                <span>Studio</span>
              </button>
              <button
                ref={courseBtnRef}
                type="button"
                onClick={() => onEnvToggle(true)}
                aria-pressed={selectedOption === 'environment'}
                className={`relative z-10 inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider cursor-pointer transition-colors duration-200 whitespace-nowrap ${
                  selectedOption === 'environment'
                    ? 'text-[#111418]'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                <GolfCourseMiniIcon className="w-3 h-3 shrink-0" />
                <span>Course</span>
              </button>
            </div>
          )}
          */}

          {onCoverVisibilityToggle && showCoverToggle && (
            <div
              id="tour-cover-toggle-mobile"
              role="group"
              aria-label="Toggle Cart Cover Covered or Uncovered"
              className="relative grid grid-cols-2 pointer-events-auto items-center h-[30px] min-w-[184px] p-1 rounded-full bg-[#111418]/92 backdrop-blur-md border border-white/12 shadow-[0_6px_20px_rgba(0,0,0,0.22)] select-none"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#FFD000] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
                style={{
                  transform: isCartCoverVisible ? 'translateX(0%)' : 'translateX(100%)',
                }}
              />
              <button
                type="button"
                onClick={() => onCoverVisibilityToggle(true)}
                aria-pressed={isCartCoverVisible}
                className={`relative z-10 h-full inline-flex items-center justify-center gap-1 px-2 text-[10px] font-semibold uppercase tracking-wider cursor-pointer transition-colors duration-200 whitespace-nowrap ${
                  isCartCoverVisible ? 'text-[#111418]' : 'text-white/85 hover:text-white'
                }`}
              >
                <CoveredIcon className="w-3 h-3 shrink-0" />
                <span>Covered</span>
              </button>
              <button
                type="button"
                onClick={() => onCoverVisibilityToggle(false)}
                aria-pressed={!isCartCoverVisible}
                className={`relative z-10 h-full inline-flex items-center justify-center gap-1 px-2 text-[10px] font-semibold uppercase tracking-wider cursor-pointer transition-colors duration-200 whitespace-nowrap ${
                  !isCartCoverVisible ? 'text-[#111418]' : 'text-white/85 hover:text-white'
                }`}
              >
                <UncoveredIcon className="w-3 h-3 shrink-0" />
                <span>Uncovered</span>
              </button>
            </div>
          )}

          {onFoldToggle && showFoldToggle && selectedEnclosure && (
            <div
              id="tour-fold-toggle-mobile"
              role="group"
              aria-label="Toggle Enclosure Fold or Unfold"
              className="relative grid grid-cols-2 pointer-events-auto items-center h-[30px] min-w-[152px] p-1 rounded-full bg-[#111418]/92 backdrop-blur-md border border-white/12 shadow-[0_6px_20px_rgba(0,0,0,0.22)] select-none"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#FFD000] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
                style={{
                  transform: isFolded ? 'translateX(0%)' : 'translateX(100%)',
                }}
              />
              <button
                type="button"
                onClick={() => onFoldToggle(true)}
                aria-pressed={isFolded}
                className={`relative z-10 h-full inline-flex items-center justify-center gap-1 px-2 text-[10px] font-semibold uppercase tracking-wider cursor-pointer transition-colors duration-200 whitespace-nowrap ${
                  isFolded ? 'text-[#111418]' : 'text-white/85 hover:text-white'
                }`}
              >
                <EnclosureFoldIcon className="w-3 h-3 shrink-0" />
                <span>Fold</span>
              </button>
              <button
                type="button"
                onClick={() => onFoldToggle(false)}
                aria-pressed={!isFolded}
                className={`relative z-10 h-full inline-flex items-center justify-center gap-1 px-2 text-[10px] font-semibold uppercase tracking-wider cursor-pointer transition-colors duration-200 whitespace-nowrap ${
                  !isFolded ? 'text-[#111418]' : 'text-white/85 hover:text-white'
                }`}
              >
                <EnclosureUnfoldIcon className="w-3 h-3 shrink-0" />
                <span>Unfold</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Desktop Bottom-Left Covered / Uncovered Toggle (Club Pro Dark/Yellow Aesthetic) */}
      {onCoverVisibilityToggle && showCoverToggle && (
        <div className="hidden md:flex absolute bottom-4 left-4 lg:bottom-5 lg:left-5 z-20 pointer-events-none select-none">
          <div
            id="tour-cover-toggle"
            role="group"
            aria-label="Toggle Cart Cover Covered or Uncovered"
            className="pointer-events-auto relative grid grid-cols-2 items-stretch w-[248px] lg:w-[268px] h-[40px] lg:h-[42px] rounded-full bg-[#111418]/92 backdrop-blur-md border border-white/15 p-1 shadow-[0_8px_24px_rgba(0,0,0,0.2)] overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#FFD000] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
              style={{
                transform: isCartCoverVisible ? 'translate3d(0%, 0, 0)' : 'translate3d(100%, 0, 0)',
              }}
            />
            <button
              type="button"
              onClick={() => onCoverVisibilityToggle(true)}
              aria-pressed={isCartCoverVisible}
              title="Show Cart Covered"
              className={`relative z-10 h-full flex items-center justify-center gap-1.5 px-3 cursor-pointer transition-colors duration-250 ${
                isCartCoverVisible ? 'text-[#111418]' : 'text-white/80 hover:text-white'
              }`}
            >
              <CoveredIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.07em] whitespace-nowrap">
                Covered
              </span>
            </button>
            <button
              type="button"
              onClick={() => onCoverVisibilityToggle(false)}
              aria-pressed={!isCartCoverVisible}
              title="Show Cart Uncovered"
              className={`relative z-10 h-full flex items-center justify-center gap-1.5 px-3 cursor-pointer transition-colors duration-250 ${
                !isCartCoverVisible ? 'text-[#111418]' : 'text-white/80 hover:text-white'
              }`}
            >
              <UncoveredIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.07em] whitespace-nowrap">
                Uncovered
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Desktop Bottom-Right Fold / Unfold Toggle (Club Pro Dark/Yellow Aesthetic) */}
      {onFoldToggle && showFoldToggle && selectedEnclosure && (
        <div className="hidden md:flex absolute bottom-4 right-4 lg:bottom-5 lg:right-5 z-20 pointer-events-none select-none">
          <div
            id="tour-fold-toggle"
            role="group"
            aria-label="Toggle Enclosure Fold or Unfold"
            className="pointer-events-auto relative grid grid-cols-2 items-stretch w-[204px] lg:w-[220px] h-[40px] lg:h-[42px] rounded-full bg-[#111418]/92 backdrop-blur-md border border-white/15 p-1 shadow-[0_8px_24px_rgba(0,0,0,0.2)] overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#FFD000] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
              style={{
                transform: isFolded ? 'translate3d(0%, 0, 0)' : 'translate3d(100%, 0, 0)',
              }}
            />
            <button
              type="button"
              onClick={() => onFoldToggle(true)}
              aria-pressed={isFolded}
              title="Fold Enclosure"
              className={`relative z-10 h-full flex items-center justify-center gap-1.5 px-3 cursor-pointer transition-colors duration-250 ${
                isFolded ? 'text-[#111418]' : 'text-white/80 hover:text-white'
              }`}
            >
              <EnclosureFoldIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.07em] whitespace-nowrap">
                Fold
              </span>
            </button>
            <button
              type="button"
              onClick={() => onFoldToggle(false)}
              aria-pressed={!isFolded}
              title="Unfold Enclosure"
              className={`relative z-10 h-full flex items-center justify-center gap-1.5 px-3 cursor-pointer transition-colors duration-250 ${
                !isFolded ? 'text-[#111418]' : 'text-white/80 hover:text-white'
              }`}
            >
              <EnclosureUnfoldIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.07em] whitespace-nowrap">
                Unfold
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Desktop Bottom-Left Floating Studio / Golf Course Toggle hidden per user request (GolfCourse sent by default)
      {onEnvToggle && (
        <div className="hidden md:flex absolute bottom-4 left-4 lg:bottom-5 lg:left-5 z-20 pointer-events-none select-none">
          <div
            id="tour-env-toggle"
            role="group"
            aria-label="Toggle Environment"
            className="pointer-events-auto relative grid grid-cols-2 items-stretch w-[236px] lg:w-[254px] h-[40px] lg:h-[42px] rounded-full bg-[#111418]/92 backdrop-blur-md border border-white/15 p-1 shadow-[0_8px_24px_rgba(0,0,0,0.2)] overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#FFD000] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
              style={{
                transform: isStudio ? 'translate3d(0%, 0, 0)' : 'translate3d(100%, 0, 0)',
              }}
            />

            <button
              type="button"
              onClick={() => onEnvToggle(false)}
              aria-pressed={isStudio}
              title="Switch to Studio Environment"
              className={`relative z-10 h-full flex items-center justify-center gap-1.5 px-3 cursor-pointer transition-colors duration-250 ${
                isStudio ? 'text-[#111418]' : 'text-white/80 hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
              <span className="text-[11px] font-semibold uppercase tracking-[0.07em] leading-none whitespace-nowrap">
                Studio
              </span>
            </button>

            <button
              type="button"
              onClick={() => onEnvToggle(true)}
              aria-pressed={!isStudio}
              title="Switch to Golf Course Environment"
              className={`relative z-10 h-full flex items-center justify-center gap-1.5 px-3 cursor-pointer transition-colors duration-250 ${
                !isStudio ? 'text-[#111418]' : 'text-white/80 hover:text-white'
              }`}
            >
              <GolfCourseMiniIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.07em] leading-none whitespace-nowrap">
                Golf Course
              </span>
            </button>
          </div>
        </div>
      )}
      */}
    </div>
  );
};

export default CustomizerViewport;
