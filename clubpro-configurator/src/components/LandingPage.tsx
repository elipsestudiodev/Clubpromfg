import React, { useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import heroDesktopImg from '../assets/clubpro-hero-desktop.webp';
import heroMobileImg from '../assets/clubpro-hero-mobile.webp';

export interface LandingPageProps {
  onStartBuild: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onStartBuild }) => {
  useEffect(() => {
    document.title = 'Customize Your Golf Cart | Club Pro 3D Configurator';
  }, []);

  return (
    <main className="relative flex-1 min-h-0 h-full w-full overflow-hidden select-none bg-white">
      {/* =========================================================================
          Mobile View (< md) — Exact Match to Club Pro Mobile Mockup
          ========================================================================= */}
      <div
        className="flex md:hidden relative w-full h-full flex-col justify-start items-center bg-cover bg-bottom bg-no-repeat pt-9 sm:pt-12 pb-6 px-5 z-10"
        style={{ backgroundImage: `url(${heroMobileImg})` }}
      >
        <section className="relative z-20 flex flex-col items-center text-center w-full max-w-[340px] sm:max-w-[420px]">
          <span className="font-['Poppins',sans-serif] text-[10.5px] sm:text-[11.5px] font-medium uppercase tracking-[0.34em] text-[#111418] mb-3">
            3D CONFIGURATOR
          </span>

          <h1 className="font-['Poppins',sans-serif] text-[clamp(2rem,9.2vw,3.1rem)] leading-[1.08] tracking-[-0.02em] mb-3.5">
            <span className="block font-light text-[#111418]">Customize Your</span>
            <span className="block font-bold text-[#FFD200]">Golf Cart</span>
          </h1>

          <p className="font-['Poppins',sans-serif] text-[12.5px] sm:text-[14px] text-[#374151] leading-[1.6] max-w-[300px] sm:max-w-[370px] mx-auto font-normal mb-5">
            Design, customize, and visualize your golf cart in 3D with real options, colors, and
            accessories.
          </p>

          <button
            type="button"
            onClick={onStartBuild}
            id="btn-start-build-mob"
            className="inline-flex items-center justify-center gap-3.5 rounded-full bg-[#FFD200] hover:bg-[#F2C400] active:bg-[#E0B400] text-[#111418] px-8 py-3 text-[13.5px] sm:text-[15px] font-semibold transition-all duration-200 cursor-pointer shadow-[0_8px_22px_rgba(255,210,0,0.34)] active:scale-[0.98] group select-none"
          >
            <span>Start Building</span>
            <ArrowRight className="w-4 h-4 stroke-[2.2] transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </section>
      </div>

      {/* =========================================================================
          Desktop View (>= md) — Exact Match to Club Pro Desktop Hero Mockup
          ========================================================================= */}
      <div className="hidden md:flex relative w-full h-full flex-col items-center justify-center overflow-hidden">
        {/* Official Full-Bleed Sunlit Golf Course + Cream Golf Cart Hero Image */}
        <div
          className="absolute inset-0 w-full h-full bg-cover bg-center bg-no-repeat pointer-events-none"
          style={{ backgroundImage: `url(${heroDesktopImg})` }}
          aria-hidden="true"
        />

        {/* Whisper-soft luminous center airiness so dark/yellow headline pops identically to mockup */}
        <div
          className="absolute inset-0 pointer-events-none z-10"
          style={{
            background:
              'radial-gradient(ellipse 46% 52% at 50% 42%, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.16) 62%, rgba(255,255,255,0) 100%)',
          }}
          aria-hidden="true"
        />

        {/* Centered Hero Typography & Pill CTA positioned cleanly in upper-middle sky */}
        <div className="relative z-20 flex flex-col items-center text-center px-6 -mt-[8vh] lg:-mt-[9vh] max-w-[680px] xl:max-w-[740px]">
          <span className="font-['Poppins',sans-serif] text-[12px] lg:text-[13.5px] xl:text-[14.5px] font-medium uppercase tracking-[0.38em] text-[#111418] mb-3.5 lg:mb-4">
            3D CONFIGURATOR
          </span>

          <h1 className="font-['Poppins',sans-serif] text-[clamp(2.9rem,min(5vw,8.8vh),4.85rem)] leading-[1.07] tracking-[-0.02em] mb-4 lg:mb-5">
            <span className="block font-light text-[#111418] whitespace-nowrap">
              Customize Your
            </span>
            <span className="block font-bold text-[#FFD200] whitespace-nowrap">
              Golf Cart
            </span>
          </h1>

          <p className="font-['Poppins',sans-serif] text-[clamp(0.92rem,min(1.15vw,2vh),1.125rem)] text-[#374151] leading-[1.62] max-w-[500px] lg:max-w-[540px] mb-6 lg:mb-7 font-normal">
            Design, customize, and visualize your golf cart in 3D with
            <br className="hidden sm:inline" /> real options, colors, and accessories.
          </p>

          <button
            type="button"
            onClick={onStartBuild}
            id="btn-start-build"
            className="inline-flex items-center justify-center gap-4 rounded-full bg-[#FFD200] hover:bg-[#F2C400] active:bg-[#E0B400] text-[#111418] px-9 lg:px-11 py-3.5 lg:py-[15px] text-[14.5px] lg:text-[16px] font-semibold transition-all duration-200 cursor-pointer shadow-[0_10px_28px_rgba(255,210,0,0.36)] hover:shadow-[0_14px_32px_rgba(255,210,0,0.48)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] group select-none"
          >
            <span>Start Building</span>
            <ArrowRight className="w-[18px] h-[18px] stroke-[2.1] transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </div>
      </div>
    </main>
  );
};

export default LandingPage;
