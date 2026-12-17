import React from 'react';

export interface DesktopGolfTrackSvgProps {
  activeIsMobile: boolean;
  isReady: boolean;
  mode: 'docked' | 'travel';
  currentPercentage: number;
  centerlineD: string;
  desktopCenterlineRef: React.RefObject<SVGPathElement | null>;
  desktopMaskPathRef: React.RefObject<SVGPathElement | null>;
  desktopCartGroupRef: React.RefObject<SVGGElement | null>;
  desktopMovingHeadRef: React.RefObject<SVGGElement | null>;
  desktopEndBadgeGroupRef: React.RefObject<SVGGElement | null>;
  desktopPercentageTextRef: React.RefObject<SVGTextElement | null>;
}

export const DesktopGolfTrackSvg: React.FC<DesktopGolfTrackSvgProps> = ({
  activeIsMobile,
  isReady,
  mode,
  currentPercentage,
  centerlineD,
  desktopCenterlineRef,
  desktopMaskPathRef,
  desktopCartGroupRef,
  desktopMovingHeadRef,
  desktopEndBadgeGroupRef,
  desktopPercentageTextRef,
}) => {
  return (
    <div
      className={
        activeIsMobile
          ? 'hidden'
          : 'hidden md:block w-full max-w-5xl lg:max-w-[1080px] mx-auto'
      }
    >
      <svg
        viewBox="0 0 1200 390"
        className="w-full h-auto overflow-visible select-none drop-shadow-xs"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Vibrant Club Pro Green Progress Track Gradient */}
          <linearGradient id="clubpro-track-grad-desktop" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#EAB800" />
            <stop offset="55%" stopColor="#FFD000" />
            <stop offset="100%" stopColor="#FFE047" />
          </linearGradient>

          {/* Soft Water Hazard Lagoon Gradients */}
          <linearGradient id="golf-pond-grad-desktop" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#EAF4FB" />
            <stop offset="55%" stopColor="#D7EAF7" />
            <stop offset="100%" stopColor="#C4E0F2" />
          </linearGradient>
          <linearGradient id="golf-pond-deep-desktop" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#C1DEF2" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#A9CFE8" stopOpacity="0.45" />
          </linearGradient>

          {/* Subtle Sand Bunker Gradient */}
          <linearGradient id="golf-bunker-grad-desktop" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FAF6E9" />
            <stop offset="100%" stopColor="#F1E8CE" />
          </linearGradient>

          {/* Top-Down Architectural Tree Canopy Symbol */}
          <g id="golf-tree-desktop">
            <path
              d="M 0 -17 C 2.5 -17, 4.3 -15.6, 5.2 -13.6 C 7.2 -15, 10 -14.5, 11.9 -12.7 C 13.7 -10.9, 14.1 -8, 12.7 -6 C 15 -5.1, 16.5 -2.9, 16.5 0 C 16.5 2.9, 15 5.1, 12.7 6 C 14.1 8, 13.7 10.9, 11.9 12.7 C 10 14.5, 7.2 15, 5.2 13.6 C 4.3 15.6, 2.5 17, 0 17 C -2.5 17, -4.3 15.6, -5.2 13.6 C -7.2 15, -10 14.5, -11.9 12.7 C -13.7 10.9, -14.1 8, -12.7 6 C -15 5.1, -16.5 2.9, -16.5 0 C -16.5 -2.9, -15 -5.1, -12.7 -6 C -14.1 -8, -13.7 -10.9, -11.9 -12.7 C -10 -14.5, -7.2 -15, -5.2 -13.6 C -4.3 -15.6, -2.5 -17, 0 -17 Z"
              fill="#FFFDF5"
              stroke="#8B9688"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <circle cx="0" cy="0" r="1.4" fill="#8B9688" />
          </g>

          {/* Grass Tuft Symbol */}
          <g id="golf-grass-desktop" stroke="#8F9A8B" strokeWidth="1.5" strokeLinecap="round">
            <line x1="0" y1="1" x2="0" y2="-11" />
            <line x1="-5.5" y1="0.5" x2="-9.5" y2="-6.8" />
            <line x1="5.5" y1="0.5" x2="9.5" y2="-6.8" />
          </g>

          {/* Top-Down Golf Cart Symbol (Centered at 0,0, facing +X) */}
          <g id="customizer-golf-cart-desktop">
            {/* Soft Ground Shadow */}
            <rect
              x="-21"
              y="-13"
              width="44"
              height="26"
              rx="7"
              fill="#111418"
              opacity="0.18"
            />
            {/* Front & Rear Bumpers */}
            <rect
              x="9"
              y="-10"
              width="13"
              height="20"
              rx="4.2"
              fill="#111418"
              stroke="#111418"
              strokeWidth="1.3"
            />
            <rect
              x="-24"
              y="-10"
              width="13"
              height="20"
              rx="4.2"
              fill="#111418"
              stroke="#111418"
              strokeWidth="1.3"
            />
            {/* 4 Corner Tires */}
            <rect x="-15.5" y="-15.5" width="10" height="4.5" rx="2" fill="#111418" />
            <rect x="6" y="-15.5" width="10" height="4.5" rx="2" fill="#111418" />
            <rect x="-15.5" y="11" width="10" height="4.5" rx="2" fill="#111418" />
            <rect x="6" y="11" width="10" height="4.5" rx="2" fill="#111418" />
            {/* Crisp White Roof / Body */}
            <rect
              x="-19"
              y="-12"
              width="34"
              height="24"
              rx="4.2"
              fill="#FFFFFF"
              stroke="#111418"
              strokeWidth="1.6"
            />
            {/* Inner Roof Panel Accent */}
            <rect
              x="-12.5"
              y="-8.2"
              width="25"
              height="16.4"
              rx="2.4"
              fill="#FAF9F5"
              stroke="#E2E4E9"
              strokeWidth="1"
            />
            {/* Subtle Windshield Highlight */}
            <line
              x1="12.5"
              y1="-8"
              x2="12.5"
              y2="8"
              stroke="#FFD000"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>
        </defs>

        {/* ==================== REDESIGNED CHAMPIONSHIP FAIRWAY SHAPE ==================== */}
        <g id="desktop-golf-environment" pointerEvents="none">
          {/* Outer Sculpted Dogleg Fairway Contour */}
          <path
            d="M 30 236 C 26 164, 98 124, 178 134 C 242 142, 286 98, 362 58 C 452 12, 574 6, 686 44 C 776 74, 832 138, 902 128 C 964 118, 1012 72, 1084 78 C 1152 84, 1184 136, 1178 198 C 1172 262, 1118 308, 1044 334 C 962 364, 858 378, 774 344 C 696 312, 650 242, 562 232 C 476 222, 412 278, 324 322 C 228 370, 106 364, 54 314 C 36 296, 32 268, 30 236 Z"
            fill="#FFFFFF"
            stroke="#AEB5AC"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />

          {/* Inner Fairway Mowing Contour */}
          <path
            d="M 44 236 C 40 174, 104 138, 180 147 C 248 155, 296 110, 370 71 C 456 26, 570 21, 678 57 C 764 86, 822 150, 902 141 C 966 133, 1016 88, 1084 93 C 1142 98, 1168 144, 1163 198 C 1158 254, 1108 296, 1038 320 C 960 348, 862 362, 782 330 C 706 300, 658 228, 562 218 C 472 208, 404 266, 318 308 C 228 352, 114 348, 66 304 C 49 288, 46 264, 44 236 Z"
            fill="none"
            stroke="#E5E7EB"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />

          {/* Subtle Putting Green Collar Ring around Finish */}
          <ellipse
            cx="1084"
            cy="174"
            rx="64"
            ry="58"
            fill="#FFFBEB"
            stroke="#FDE68A"
            strokeWidth="1.3"
            strokeDasharray="5 4"
          />

          {/* Sand Bunker 1: Bottom-Left Fairway Guard */}
          <g id="desktop-sand-bunker-left">
            <path
              d="M 218 312 C 214 294, 240 284, 268 289 C 288 292, 304 282, 322 292 C 334 299, 328 318, 304 326 C 276 335, 224 334, 218 312 Z"
              fill="url(#golf-bunker-grad-desktop)"
              stroke="#D8CFB5"
              strokeWidth="1.5"
            />
            <path
              d="M 232 310 C 234 300, 254 296, 272 299 C 288 302, 302 297, 312 303"
              stroke="#E2D9BE"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeDasharray="4 4"
            />
            <circle cx="256" cy="316" r="1.2" fill="#CFC4A5" />
            <circle cx="282" cy="314" r="1.2" fill="#CFC4A5" />
            <circle cx="298" cy="310" r="1" fill="#CFC4A5" />
          </g>

          {/* Sand Bunker 2: Crest Ridge Trap */}
          <g id="desktop-sand-bunker-top">
            <path
              d="M 464 62 C 464 46, 492 38, 524 41 C 550 44, 574 52, 570 67 C 566 80, 534 78, 508 77 C 482 76, 464 76, 464 62 Z"
              fill="url(#golf-bunker-grad-desktop)"
              stroke="#D8CFB5"
              strokeWidth="1.5"
            />
            <path
              d="M 480 59 C 498 53, 526 54, 552 60"
              stroke="#E2D9BE"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeDasharray="4 4"
            />
          </g>

          {/* Water Hazard Pond: Right Dogleg Lagoon */}
          <g id="desktop-water-lagoon">
            <path
              d="M 796 184 C 794 162, 822 150, 856 155 C 880 159, 898 168, 922 162 C 948 156, 972 168, 970 188 C 968 206, 938 214, 902 210 C 874 206, 858 198, 834 204 C 810 210, 798 202, 796 184 Z"
              fill="#EDF5FB"
            />
            <path
              d="M 800 184 C 798 165, 824 155, 856 159 C 878 162, 896 171, 920 166 C 944 160, 966 170, 964 188 C 962 204, 935 210, 902 206 C 874 202, 858 194, 836 200 C 814 206, 802 199, 800 184 Z"
              fill="url(#golf-pond-grad-desktop)"
              stroke="#92BBD4"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M 818 183 C 818 171, 838 166, 860 169 C 880 172, 896 179, 916 175 C 934 171, 950 177, 948 188 C 946 198, 926 202, 902 198 C 878 194, 860 188, 840 192 C 824 195, 818 191, 818 183 Z"
              fill="url(#golf-pond-deep-desktop)"
              stroke="#A9CFE5"
              strokeWidth="1"
              strokeDasharray="5 3"
            />
            <path
              d="M 832 180 C 848 184, 866 184, 880 180"
              stroke="#FFFFFF"
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.9"
            />
            <path
              d="M 906 188 C 920 191, 934 191, 944 188"
              stroke="#FFFFFF"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.85"
            />
          </g>

          {/* Tree Clusters Framed Along the New Fairway */}
          {/* Top-Left behind Tee */}
          <use href="#golf-tree-desktop" transform="translate(86, 178) scale(0.95)" />
          <use href="#golf-tree-desktop" transform="translate(120, 168) scale(0.78)" />

          {/* Bottom-Left Tee Grove */}
          <use href="#golf-tree-desktop" transform="translate(96, 306) scale(0.98)" />
          <use href="#golf-tree-desktop" transform="translate(132, 318) scale(0.84)" />

          {/* Under Central Arch Ridge */}
          <use href="#golf-tree-desktop" transform="translate(494, 196) scale(1.04)" />
          <use href="#golf-tree-desktop" transform="translate(534, 192) scale(0.86)" />
          <use href="#golf-tree-desktop" transform="translate(568, 198) scale(0.72)" />

          {/* Top-Right Ridge Cluster */}
          <use href="#golf-tree-desktop" transform="translate(708, 96) scale(0.92)" />
          <use href="#golf-tree-desktop" transform="translate(744, 112) scale(0.78)" />

          {/* Below Putting Green */}
          <use href="#golf-tree-desktop" transform="translate(1048, 286) scale(0.96)" />
          <use href="#golf-tree-desktop" transform="translate(1086, 272) scale(0.84)" />
          <use href="#golf-tree-desktop" transform="translate(1122, 250) scale(0.74)" />

          {/* Scattered Fairway Grass Tufts */}
          <use href="#golf-grass-desktop" transform="translate(248, 192)" />
          <use href="#golf-grass-desktop" transform="translate(362, 114)" />
          <use href="#golf-grass-desktop" transform="translate(646, 86)" />
          <use href="#golf-grass-desktop" transform="translate(752, 294)" />
          <use href="#golf-grass-desktop" transform="translate(894, 330)" />
          <use href="#golf-grass-desktop" transform="translate(996, 134)" />
        </g>

        {/* Hidden Centerline Path for Exact Length & Tangent Sampling */}
        <path
          ref={desktopCenterlineRef}
          d={centerlineD}
          fill="none"
          stroke="none"
          opacity="0"
          pointerEvents="none"
        />

        {/* Subtle Upcoming Fairway Route Guide */}
        <path
          d={centerlineD}
          fill="none"
          stroke="#F5F1DE"
          strokeWidth="15"
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />

        {/* Animated Club Pro Green Progress Track */}
        <path
          ref={desktopMaskPathRef}
          d={centerlineD}
          fill="none"
          stroke="url(#clubpro-track-grad-desktop)"
          strokeWidth="15.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            strokeDasharray: '2000px',
            strokeDashoffset: '2000px',
            opacity: isReady ? 1 : 0,
            transition: 'opacity 0.15s ease-out',
          }}
        />

        {/* Start Tee Marker at (106, 244) */}
        <g transform="translate(106, 244)">
          <circle cx="0" cy="0" r="18" fill="#FFFFFF" stroke="#4B4E54" strokeWidth="2.2" />
          <circle cx="0" cy="0" r="7.2" fill="#FFD000" />
        </g>

        {/* DOCKED MODE: Finish Putting Green Badge at (1084, 174) */}
        {mode === 'docked' && (
          <g
            ref={desktopEndBadgeGroupRef}
            transform="translate(1084, 174)"
            className="transition-transform duration-300"
          >
            <circle cx="0" cy="0" r="42" fill="#FFD000" stroke="#EAB800" strokeWidth="1.5" />
            <circle cx="0" cy="0" r="31" fill="#111418" />
            <text
              ref={desktopPercentageTextRef}
              x="0"
              y="1"
              fill="#FFFFFF"
              fontFamily="'Poppins', sans-serif"
              fontSize="16.5"
              fontWeight="600"
              textAnchor="middle"
              dominantBaseline="central"
            >
              {currentPercentage}%
            </text>
          </g>
        )}

        {/* DOCKED MODE: Desktop Golf Cart Driving Along Track */}
        {mode === 'docked' && (
          <g ref={desktopCartGroupRef} transform="translate(106, 244)">
            <use href="#customizer-golf-cart-desktop" x="0" y="0" />
          </g>
        )}

        {/* TRAVEL MODE: Moving Cart + Attached Percentage Badge */}
        {mode === 'travel' && (
          <g ref={desktopMovingHeadRef} transform="translate(106, 244)">
            <use href="#customizer-golf-cart-desktop" x="0" y="0" />
            <g transform="translate(16, -44)">
              <circle cx="0" cy="0" r="30" fill="#FFD000" stroke="#18181b" strokeWidth="2" />
              <circle cx="0" cy="0" r="22" fill="#111418" />
              <text
                ref={desktopPercentageTextRef}
                x="0"
                y="1"
                fill="#FFFFFF"
                fontFamily="'Poppins', sans-serif"
                fontSize="13"
                fontWeight="700"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {currentPercentage}%
              </text>
            </g>
          </g>
        )}
      </svg>
    </div>
  );
};

export default DesktopGolfTrackSvg;
