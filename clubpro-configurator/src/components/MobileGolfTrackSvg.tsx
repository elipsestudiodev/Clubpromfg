import React from 'react';

export interface MobileGolfTrackSvgProps {
  activeIsMobile: boolean;
  isReady: boolean;
  currentPercentage: number;
  mobileCenterlineD: string;
  mobileCenterlineRef: React.RefObject<SVGPathElement | null>;
  mobileStrokePathRef: React.RefObject<SVGPathElement | null>;
  mobileCartGroupRef: React.RefObject<SVGGElement | null>;
  mobilePercentageTextRef: React.RefObject<SVGTextElement | null>;
}

export const MobileGolfTrackSvg: React.FC<MobileGolfTrackSvgProps> = ({
  activeIsMobile,
  isReady,
  currentPercentage,
  mobileCenterlineD,
  mobileCenterlineRef,
  mobileStrokePathRef,
  mobileCartGroupRef,
  mobilePercentageTextRef,
}) => {
  return (
    <div
      className={
        activeIsMobile
          ? 'block w-full max-w-[340px] xs:max-w-[360px] mx-auto'
          : 'block md:hidden w-full max-w-[340px] xs:max-w-[360px] mx-auto'
      }
    >
      <svg
        viewBox="0 30 380 415"
        className="w-full h-auto overflow-visible select-none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="clubpro-track-grad-mobile" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#EAB800" />
            <stop offset="55%" stopColor="#FFD000" />
            <stop offset="100%" stopColor="#FFE047" />
          </linearGradient>

          <linearGradient id="golf-pond-gradient-mobile" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#EAF4FB" />
            <stop offset="55%" stopColor="#D7EAF7" />
            <stop offset="100%" stopColor="#C4E0F2" />
          </linearGradient>
          <linearGradient id="golf-pond-deep-mobile" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#C1DEF2" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#A9CFE8" stopOpacity="0.45" />
          </linearGradient>
          <linearGradient id="golf-bunker-grad-mobile" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FAF6E9" />
            <stop offset="100%" stopColor="#F1E8CE" />
          </linearGradient>

          <g id="golf-tree-mobile">
            <path
              d="M 0 -12 C 1.8 -12, 3.2 -11, 3.9 -9.6 C 5.4 -10.6, 7.4 -10.2, 8.7 -9 C 10 -7.7, 10.3 -5.7, 9.2 -4.4 C 10.9 -3.7, 12 -2, 12 0 C 12 2, 10.9 3.7, 9.2 4.4 C 10.3 5.7, 10 7.7, 8.7 9 C 7.4 10.2, 5.4 10.6, 3.9 9.6 C 3.2 11, 1.8 12, 0 12 C -1.8 12, -3.2 11, -3.9 9.6 C -5.4 10.6, -7.4 10.2, -8.7 9 C -10 7.7, -10.3 5.7, -9.2 4.4 C -10.9 3.7, -12 2, -12 0 C -12 -2, -10.9 -3.7, -9.2 -4.4 C -10.3 -5.7, -10 -7.7, -8.7 -9 C -7.4 -10.2, -5.4 -10.6, -3.9 -9.6 C -3.2 -11, -1.8 -12, 0 -12 Z"
              fill="#FFFDF5"
              stroke="#8B9688"
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <circle cx="0" cy="0" r="1" fill="#8B9688" />
          </g>

          <g id="golf-grass-mobile" stroke="#8F9A8B" strokeWidth="1.2" strokeLinecap="round">
            <line x1="0" y1="1" x2="0" y2="-8.5" />
            <line x1="-4.2" y1="0.5" x2="-7" y2="-5.2" />
            <line x1="4.2" y1="0.5" x2="7" y2="-5.2" />
          </g>

          <g id="customizer-golf-cart-mobile">
            <rect x="-42" y="-25" width="84" height="50" rx="12" fill="#000000" opacity="0.18" />
            <rect
              x="20"
              y="-20"
              width="24"
              height="40"
              rx="8"
              fill="#111418"
              stroke="#111418"
              strokeWidth="2.6"
            />
            <rect
              x="-44"
              y="-20"
              width="24"
              height="40"
              rx="8"
              fill="#111418"
              stroke="#111418"
              strokeWidth="2.6"
            />
            <rect x="-32" y="-31" width="20" height="9" rx="4" fill="#111418" />
            <rect x="12" y="-31" width="20" height="9" rx="4" fill="#111418" />
            <rect x="-32" y="22" width="20" height="9" rx="4" fill="#111418" />
            <rect x="12" y="22" width="20" height="9" rx="4" fill="#111418" />
            <rect
              x="-34"
              y="-24"
              width="68"
              height="48"
              rx="8"
              fill="#FFFFFF"
              stroke="#111418"
              strokeWidth="3"
            />
            <rect
              x="-24"
              y="-16"
              width="48"
              height="32"
              rx="4"
              fill="#FAF9F5"
              stroke="#E2E4E9"
              strokeWidth="1.5"
            />
            <line
              x1="24"
              y1="-16"
              x2="24"
              y2="16"
              stroke="#FFD000"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        </defs>

        {/* ==================== REDESIGNED MOBILE FAIRWAY SHAPE ==================== */}
        <g id="mobile-golf-environment" pointerEvents="none">
          {/* Outer Sculpted Dogleg Fairway */}
          <path
            d="M 16 384 C 12 344, 48 318, 92 314 C 134 310, 152 292, 146 270 C 138 242, 74 234, 72 184 C 70 130, 118 92, 182 72 C 242 52, 312 38, 348 70 C 378 96, 372 146, 336 174 C 304 198, 256 196, 254 224 C 252 252, 318 268, 314 322 C 310 380, 248 418, 174 428 C 106 438, 20 432, 16 384 Z"
            fill="#FFFFFF"
            stroke="#AEB5AC"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />

          {/* Inner Fairway Mowing Contour */}
          <path
            d="M 24 384 C 21 350, 54 326, 96 322 C 142 318, 162 296, 154 268 C 146 238, 82 228, 81 184 C 79 136, 124 100, 184 80 C 240 61, 306 49, 340 77 C 367 100, 362 144, 329 169 C 299 191, 247 188, 245 224 C 243 258, 308 273, 305 322 C 301 374, 242 409, 172 419 C 108 428, 28 424, 24 384 Z"
            fill="none"
            stroke="#E5E7EB"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />

          {/* Subtle Putting Green Collar */}
          <circle
            cx="306"
            cy="98"
            r="39"
            fill="#FFFBEB"
            stroke="#FDE68A"
            strokeWidth="1.1"
            strokeDasharray="4 3"
          />

          {/* Mobile Sand Bunker */}
          <path
            d="M 102 346 C 102 334, 126 328, 148 334 C 166 338, 172 350, 156 356 C 138 363, 102 360, 102 346 Z"
            fill="url(#golf-bunker-grad-mobile)"
            stroke="#D8CFB5"
            strokeWidth="1.2"
          />

          {/* Mobile Water Lagoon */}
          <g id="mobile-golf-pond">
            <path
              d="M 190 198 C 194 182, 224 176, 242 188 C 258 198, 250 220, 226 222 C 204 224, 186 212, 190 198 Z"
              fill="url(#golf-pond-gradient-mobile)"
              stroke="#92BBD4"
              strokeWidth="1.3"
            />
            <path
              d="M 200 199 C 204 188, 222 184, 236 192 C 246 198, 240 212, 224 214 C 208 216, 198 208, 200 199 Z"
              fill="url(#golf-pond-deep-mobile)"
              stroke="#A9CFE5"
              strokeWidth="0.9"
              strokeDasharray="4 2.5"
            />
            <path
              d="M 206 202 C 216 205, 226 205, 234 201"
              stroke="#FFFFFF"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.9"
            />
          </g>

          {/* Trees & Grass Tufts */}
          <use href="#golf-tree-mobile" transform="translate(106, 168) scale(0.96)" />
          <use href="#golf-tree-mobile" transform="translate(104, 192) scale(0.82)" />
          <use href="#golf-tree-mobile" transform="translate(274, 344) scale(0.96)" />
          <use href="#golf-tree-mobile" transform="translate(256, 364) scale(0.82)" />
          <use href="#golf-tree-mobile" transform="translate(232, 82) scale(0.86)" />
          <use href="#golf-tree-mobile" transform="translate(252, 74) scale(0.72)" />

          <use href="#golf-grass-mobile" transform="translate(54, 346)" />
          <use href="#golf-grass-mobile" transform="translate(184, 298)" />
          <use href="#golf-grass-mobile" transform="translate(154, 126)" />
          <use href="#golf-grass-mobile" transform="translate(292, 166)" />
          <use href="#golf-grass-mobile" transform="translate(212, 404)" />
        </g>

        {/* Hidden Centerline */}
        <path
          ref={mobileCenterlineRef}
          d={mobileCenterlineD}
          fill="none"
          stroke="none"
          opacity="0"
          pointerEvents="none"
        />

        {/* Subtle Upcoming Route Guide */}
        <path
          d={mobileCenterlineD}
          fill="none"
          stroke="#F5F1DE"
          strokeWidth="8.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />

        {/* Animated Club Pro Green Stroke */}
        <path
          ref={mobileStrokePathRef}
          d={mobileCenterlineD}
          fill="none"
          stroke="url(#clubpro-track-grad-mobile)"
          strokeWidth="8.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            opacity: isReady ? 1 : 0,
            transition: 'opacity 0.15s ease-out',
          }}
        />

        {/* Start Marker at (58, 384) */}
        <g transform="translate(58, 384)">
          <circle cx="0" cy="0" r="12" fill="#FFFFFF" stroke="#4B4E54" strokeWidth="1.6" />
          <circle cx="0" cy="0" r="4.8" fill="#FFD000" />
        </g>

        {/* Finish Putting Green Badge at (306, 98) */}
        <g transform="translate(306, 98)">
          <circle cx="0" cy="0" r="27" fill="#FFD000" stroke="#EAB800" strokeWidth="1" />
          <circle cx="0" cy="0" r="20" fill="#111418" />
          <text
            ref={mobilePercentageTextRef}
            x="0"
            y="1"
            fill="#FFFFFF"
            fontFamily="'Poppins', sans-serif"
            fontSize="12.5"
            fontWeight="700"
            textAnchor="middle"
            dominantBaseline="central"
          >
            {currentPercentage}%
          </text>
        </g>

        {/* Mobile Golf Cart */}
        <g ref={mobileCartGroupRef} transform="translate(58, 384) scale(0.38)">
          <use href="#customizer-golf-cart-mobile" x="0" y="0" />
        </g>
      </svg>
    </div>
  );
};

export default MobileGolfTrackSvg;
