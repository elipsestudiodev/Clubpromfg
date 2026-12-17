import React from 'react';
import { Mail, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import ClubProLogo from './ClubProLogo';

interface HeaderProps {
  variant?: 'default' | 'landing';
  onSaveBuild?: () => void;
  onContactUs?: () => void;
  cartTotalPrice?: number;
  cartItemCount?: number;
  isCartDrawerOpen?: boolean;
  onToggleCartDrawer?: () => void;
  saveFeedback?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onSaveBuild: _onSaveBuild,
  onContactUs,
  cartTotalPrice,
  cartItemCount = 0,
  isCartDrawerOpen = false,
  onToggleCartDrawer,
  saveFeedback: _saveFeedback = false,
}) => {
  void _onSaveBuild;
  void _saveFeedback;
  const showCartWidget = Boolean(onToggleCartDrawer && typeof cartTotalPrice === 'number');

  return (
    <header className="w-full shrink-0 relative z-50 bg-white select-none">
      {/* Top Club Pro Signature Yellow Announcement Bar */}
      <div className="w-full h-[28px] sm:h-[30px] bg-[#FFD200] text-[#111418] px-3 flex items-center justify-center">
        <div className="max-w-[1600px] mx-auto flex items-center justify-center gap-4 sm:gap-6 md:gap-8 overflow-hidden">
          <span className="font-condensed text-[10.5px] sm:text-[11px] md:text-[12px] font-bold uppercase tracking-[0.04em] whitespace-nowrap leading-none">
            THE MOST TRUSTED GOLF CART ACCESSORIES SINCE 1989
          </span>
          <span className="hidden sm:inline text-[#111418] text-[9px] leading-none" aria-hidden="true">
            •
          </span>
          <span className="hidden sm:inline font-condensed text-[11px] md:text-[12px] font-bold uppercase tracking-[0.04em] whitespace-nowrap leading-none">
            PREMIUM QUALITY GUARANTEED
          </span>
          <span className="hidden lg:inline text-[#111418] text-[9px] leading-none" aria-hidden="true">
            •
          </span>
          <span className="hidden lg:inline font-condensed text-[11px] md:text-[12px] font-bold uppercase tracking-[0.04em] whitespace-nowrap leading-none">
            INDUSTRY LEADING 5 YEAR ENCLOSURE WARRANTY
          </span>
        </div>
      </div>

      {/* Main White Navigation Bar */}
      <div className="w-full h-[64px] md:h-[74px] bg-white shadow-[0_4px_20px_rgba(17,20,24,0.04)] px-4 sm:px-7 md:px-10 lg:px-12 flex items-center justify-between gap-3">
        <div className="flex items-center min-w-0">
          <Link
            to="/"
            className="flex items-center shrink-0 transition-transform duration-200 hover:scale-[1.02]"
            title="Club Pro Home"
            id="brand-logo"
          >
            <ClubProLogo className="h-[42px] sm:h-[48px] md:h-[54px] w-auto" />
          </Link>
        </div>

        <nav className="flex items-center gap-3 sm:gap-6 md:gap-7 shrink-0">
          {onContactUs && (
            <button
              type="button"
              id="btn-contact-us"
              onClick={onContactUs}
              title="Contact customer support"
              className="group inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[#111418] hover:bg-[#f3f4f6] font-medium text-[13px] md:text-[13.5px] cursor-pointer transition-colors duration-200 select-none"
            >
              <Mail className="w-[17px] h-[17px] text-[#111418] shrink-0" strokeWidth={1.75} />
              <span className="hidden sm:inline whitespace-nowrap">Contact Us</span>
            </button>
          )}

          {showCartWidget && (
            <>
              <span className="md:hidden w-px h-6 bg-[#e5e7eb] shrink-0" aria-hidden="true" />
              <button
                type="button"
                id="btn-view-cart-mobile"
                onClick={onToggleCartDrawer}
                title={isCartDrawerOpen ? 'Close build summary' : 'View build summary'}
                className="md:hidden group inline-flex items-center gap-2 bg-[#FFD200] hover:bg-[#F2C400] text-[#111418] rounded-full px-3 py-1.5 cursor-pointer select-none shadow-xs transition-colors"
              >
                <div className="relative flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4 text-[#111418]" strokeWidth={2.1} />
                  {cartItemCount > 0 && (
                    <span className="absolute -top-2 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#111418] text-[#FFD200] text-[9.5px] font-bold flex items-center justify-center leading-none">
                      {cartItemCount}
                    </span>
                  )}
                </div>
                <span className="text-xs font-bold leading-none tabular-nums">
                  $
                  {cartTotalPrice!.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
};

export default Header;
