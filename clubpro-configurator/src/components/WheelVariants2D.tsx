import React from 'react';

export interface WheelVariantSpec {
  id: string;
  label: string;
  /** Main rubber tire outer radius (before perimeter tread blocks) */
  outerR: number;
  /** Inner rim seat radius (controls sidewall thickness — smaller = meatier off-road tire) */
  rimR: number;
  /** Accent stroke highlight used for the brief CAD morph ring pulse */
  accentColor: string;
  /** Mini progress bar tyre rim tint (kept bright & legible at 30px) */
  miniRimColor: string;
}

export const WHEEL_SPECS: readonly WheelVariantSpec[] = [
  {
    id: 'gold-street',
    label: 'Champagne Gold 6-Twin-Spoke Street',
    outerR: 109.5,
    rimR: 86,
    accentColor: '#FFD200',
    miniRimColor: '#E8CF92',
  },
  {
    id: 'all-terrain-silver',
    label: 'Chunky All-Terrain Machined Silver',
    outerR: 106.5,
    rimR: 72,
    accentColor: '#FFD200',
    miniRimColor: '#E6E9EE',
  },
  {
    id: 'gloss-black-5spoke',
    label: 'Sport Performance Gloss Black 5-Spoke',
    outerR: 109.5,
    rimR: 85,
    accentColor: '#FFD200',
    miniRimColor: '#D6DCE5',
  },
  {
    id: 'bronze-mesh',
    label: 'Touring Satin Bronze Honeycomb Mesh',
    outerR: 109,
    rimR: 82,
    accentColor: '#FFD200',
    miniRimColor: '#D7B07D',
  },
  {
    id: 'bronze-offroad',
    label: 'Heavy Off-Road Knobby Matte Bronze',
    outerR: 105.5,
    rimR: 74,
    accentColor: '#FFD200',
    miniRimColor: '#CE9F68',
  },
] as const;

const CX = 160;
const CY = 160;

function polar(r: number, deg: number): [number, number] {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [CX + r * Math.cos(rad), CY + r * Math.sin(rad)];
}

function pt(r: number, deg: number): string {
  const [x, y] = polar(r, deg);
  return `${x.toFixed(2)} ${y.toFixed(2)}`;
}

/**
 * Shared 2D flat-modern SVG gradient & filter definitions for all 5 wheels.
 */
export const Wheel2DDefs: React.FC = () => (
  <defs>
    {/* Crisp 2D matte charcoal rubber radial tone */}
    <radialGradient id="cp2d-tire-rubber" cx="48%" cy="44%" r="56%">
      <stop offset="56%" stopColor="#262B32" />
      <stop offset="86%" stopColor="#1C2026" />
      <stop offset="100%" stopColor="#14171C" />
    </radialGradient>

    {/* Dark recessed inner barrel behind spokes */}
    <radialGradient id="cp2d-barrel" cx="50%" cy="50%" r="52%">
      <stop offset="0%" stopColor="#22262D" />
      <stop offset="72%" stopColor="#181B20" />
      <stop offset="100%" stopColor="#121418" />
    </radialGradient>

    {/* 1. Champagne Gold 2D Metallic Finish */}
    <linearGradient id="cp2d-gold" x1="15%" y1="10%" x2="85%" y2="90%">
      <stop offset="0%" stopColor="#EAD49D" />
      <stop offset="50%" stopColor="#D4B572" />
      <stop offset="100%" stopColor="#B89752" />
    </linearGradient>

    {/* 2. Machined Alloy Silver 2D Metallic Finish */}
    <linearGradient id="cp2d-silver" x1="15%" y1="10%" x2="85%" y2="90%">
      <stop offset="0%" stopColor="#EFF2F6" />
      <stop offset="52%" stopColor="#D5DBE3" />
      <stop offset="100%" stopColor="#B8C0CC" />
    </linearGradient>

    {/* 3. Gloss Piano-Black 2D Metallic Finish (with clear contrast against barrel) */}
    <linearGradient id="cp2d-piano-black" x1="12%" y1="8%" x2="88%" y2="92%">
      <stop offset="0%" stopColor="#434A56" />
      <stop offset="45%" stopColor="#2A2F38" />
      <stop offset="100%" stopColor="#1B1F26" />
    </linearGradient>

    {/* 4 & 5. Warm Satin Bronze 2D Metallic Finish */}
    <linearGradient id="cp2d-bronze" x1="15%" y1="10%" x2="85%" y2="90%">
      <stop offset="0%" stopColor="#D6AD7B" />
      <stop offset="52%" stopColor="#B78B56" />
      <stop offset="100%" stopColor="#946D3E" />
    </linearGradient>
  </defs>
);

/**
 * Distinct 2D Vector Outer Perimeter Tread Lugs (rendered behind the rubber casing
 * so lugs emerge organically out of the tire circumference with zero seam).
 */
export const OuterTreadLugs2D: React.FC<{ index: number }> = ({ index }) => {
  switch (index) {
    // 0: Sleek Low-Profile Street Tire (fine 36-pitch touring edge notches)
    case 0: {
      const count = 36;
      return (
        <g>
          {Array.from({ length: count }, (_, i) => (
            <rect
              key={i}
              x="156.8"
              y="47.8"
              width="6.4"
              height="6.2"
              rx="1.6"
              fill="#171A20"
              transform={`rotate(${i * (360 / count)} ${CX} ${CY})`}
            />
          ))}
        </g>
      );
    }

    // 1: Chunky All-Terrain Tire (24 deep squared perimeter tread blocks)
    case 1: {
      const count = 24;
      return (
        <g>
          {Array.from({ length: count }, (_, i) => (
            <path
              key={i}
              d="M 152.8 56 L 154.6 46 L 165.4 46 L 167.2 56 Z"
              fill="#16191F"
              transform={`rotate(${i * (360 / count)} ${CX} ${CY})`}
            />
          ))}
        </g>
      );
    }

    // 2: Sport Street Performance Tire (clean aerodynamic 40-tick low-profile rim edge)
    case 2: {
      const count = 40;
      return (
        <g>
          {Array.from({ length: count }, (_, i) => (
            <rect
              key={i}
              x="157.6"
              y="48.5"
              width="4.8"
              height="5"
              rx="1.3"
              fill="#15181E"
              transform={`rotate(${i * (360 / count)} ${CX} ${CY})`}
            />
          ))}
        </g>
      );
    }

    // 3: Touring Street Ribbed Tire (30 clean geometric touring blocks)
    case 3: {
      const count = 30;
      return (
        <g>
          {Array.from({ length: count }, (_, i) => (
            <rect
              key={i}
              x="155.8"
              y="47.4"
              width="8.4"
              height="6.4"
              rx="1.8"
              fill="#181B21"
              transform={`rotate(${i * (360 / count)} ${CX} ${CY})`}
            />
          ))}
        </g>
      );
    }

    // 4: Heavy Off-Road Mud-Terrain Tire (18 massive knobby mud lugs with tread sipes)
    case 4:
    default: {
      const count = 18;
      return (
        <g>
          {Array.from({ length: count }, (_, i) => (
            <g key={i} transform={`rotate(${i * (360 / count)} ${CX} ${CY})`}>
              <path
                d="M 150.2 57.5 L 152.6 44.2 L 167.4 44.2 L 169.8 57.5 Z"
                fill="#14171C"
              />
              {/* Subtle carved center sipe notch on each mud lug */}
              <rect x="158.6" y="45.6" width="2.8" height="5" rx="1" fill="#2A303A" />
            </g>
          ))}
        </g>
      );
    }
  }
};

/**
 * Distinct 2D Vector Tire Sidewall Graphics (molded shoulder traction blocks & contour rings,
 * rendered crisply ON TOP of the morphing rubber casing).
 */
export const SidewallDetail2D: React.FC<{ index: number }> = ({ index }) => {
  switch (index) {
    // 0: Sleek Low-Profile Street Sidewall
    case 0:
      return (
        <g>
          <circle
            cx={CX}
            cy={CY}
            r="102.5"
            stroke="#343B46"
            strokeWidth="1.6"
            strokeDasharray="12 6"
            opacity="0.65"
          />
          <circle cx={CX} cy={CY} r="95" stroke="#12151A" strokeWidth="1.8" opacity="0.85" />
        </g>
      );

    // 1: Chunky All-Terrain Sidewall Shoulder Traction Blocks
    case 1: {
      const count = 24;
      return (
        <g>
          {Array.from({ length: count }, (_, i) => (
            <rect
              key={i}
              x="156.4"
              y="56.8"
              width="7.2"
              height="7.5"
              rx="1.8"
              fill="#2F3641"
              opacity="0.88"
              transform={`rotate(${i * (360 / count)} ${CX} ${CY})`}
            />
          ))}
          <circle cx={CX} cy={CY} r="89.5" stroke="#313844" strokeWidth="2" opacity="0.65" />
          <circle cx={CX} cy={CY} r="80.5" stroke="#13161B" strokeWidth="2" opacity="0.8" />
        </g>
      );
    }

    // 2: Sport Street Smooth Performance Sidewall
    case 2:
      return (
        <g>
          <circle cx={CX} cy={CY} r="103" stroke="#373E4B" strokeWidth="1.8" opacity="0.72" />
          <circle cx={CX} cy={CY} r="96" stroke="#12151A" strokeWidth="2" opacity="0.85" />
        </g>
      );

    // 3: Touring Street Ribbed Sidewall
    case 3:
      return (
        <g>
          <circle cx={CX} cy={CY} r="101.5" stroke="#333A45" strokeWidth="1.8" opacity="0.68" />
          <circle cx={CX} cy={CY} r="93" stroke="#13161B" strokeWidth="2" opacity="0.8" />
        </g>
      );

    // 4: Heavy Off-Road Side-Biter Mud Lugs on Thick Sidewall
    case 4:
    default: {
      const count = 18;
      return (
        <g>
          {Array.from({ length: count }, (_, i) => (
            <path
              key={i}
              d="M 154.5 57.5 L 165.5 57.5 L 163.2 68 L 156.8 68 Z"
              fill="#2E3540"
              opacity="0.92"
              transform={`rotate(${i * (360 / count)} ${CX} ${CY})`}
            />
          ))}
          <circle cx={CX} cy={CY} r="88.5" stroke="#303742" strokeWidth="2" opacity="0.62" />
          <circle cx={CX} cy={CY} r="81.5" stroke="#12151A" strokeWidth="1.8" opacity="0.82" />
        </g>
      );
    }
  }
};

/**
 * Distinct 2D Vector Rim & Spoke Architecture for each of the 5 custom wheels.
 */
export const RimDesign2D: React.FC<{ index: number }> = ({ index }) => {
  switch (index) {
    // 0: Champagne Gold 6-Twin-Spoke Street Rim (rimR = 86)
    case 0: {
      const spokes = [0, 60, 120, 180, 240, 300];
      const lugs = [45, 135, 225, 315];
      return (
        <g>
          {/* Outer machined gold rim lip */}
          <circle cx={CX} cy={CY} r="83.2" stroke="url(#cp2d-gold)" strokeWidth="5.8" fill="none" />
          <circle cx={CX} cy={CY} r="79.5" stroke="#16191E" strokeWidth="1.6" fill="none" />

          {/* 6 crisp parallel twin-bar champagne gold spokes */}
          {spokes.map((angle) => (
            <g key={angle} transform={`rotate(${angle} ${CX} ${CY})`}>
              {/* Left rail of twin spoke */}
              <path
                d="M 150.2 134 L 146.5 79.5 L 154.5 79.5 L 156.6 134 Z"
                fill="url(#cp2d-gold)"
              />
              {/* Right rail of twin spoke */}
              <path
                d="M 163.4 134 L 165.5 79.5 L 173.5 79.5 L 169.8 134 Z"
                fill="url(#cp2d-gold)"
              />
              {/* Crisp 2D highlight edges */}
              <line x1="150.5" y1="81" x2="153.2" y2="132" stroke="#F6E5BD" strokeWidth="1.1" opacity="0.65" />
              <line x1="169.5" y1="81" x2="166.8" y2="132" stroke="#F6E5BD" strokeWidth="1.1" opacity="0.65" />
            </g>
          ))}

          {/* Stepped gold hub + 4 metallic lug nuts + black center cap */}
          <circle cx={CX} cy={CY} r="28.5" fill="url(#cp2d-gold)" />
          <circle cx={CX} cy={CY} r="24.5" stroke="#9B7E42" strokeWidth="1.4" fill="none" />
          {lugs.map((angle) => {
            const [lx, ly] = polar(18.5, angle);
            return (
              <circle
                key={angle}
                cx={lx}
                cy={ly}
                r="3.7"
                fill="#22262E"
                stroke="#F2E4C2"
                strokeWidth="1.6"
              />
            );
          })}
          <circle cx={CX} cy={CY} r="11.8" fill="#181B21" stroke="#E8D29B" strokeWidth="2.2" />
          <circle cx={CX} cy={CY} r="7.5" fill="#252A32" />
        </g>
      );
    }

    // 1: Chunky All-Terrain Machined Silver 6-Split-Spoke Beadlock Rim (rimR = 72)
    case 1: {
      const spokes = [0, 60, 120, 180, 240, 300];
      const rivets = Array.from({ length: 12 }, (_, i) => i * 30 + 15);
      return (
        <g>
          {/* Heavy machined beadlock outer lip */}
          <circle cx={CX} cy={CY} r="68.5" stroke="url(#cp2d-silver)" strokeWidth="7.2" fill="none" />
          <circle cx={CX} cy={CY} r="64.5" stroke="#181B21" strokeWidth="1.6" fill="none" />

          {/* 12 Beadlock perimeter bolts */}
          {rivets.map((angle) => {
            const [rx, ry] = polar(68.5, angle);
            return <circle key={angle} cx={rx} cy={ry} r="1.7" fill="#3B414D" />;
          })}

          {/* 6 chunky off-road split-window machined spokes */}
          {spokes.map((angle) => (
            <g key={angle} transform={`rotate(${angle} ${CX} ${CY})`}>
              {/* Outer thick spoke silhouette */}
              <path
                d="M 148.5 137 L 145.5 94.5 L 174.5 94.5 L 171.5 137 Z"
                fill="url(#cp2d-silver)"
              />
              {/* Dark recessed center window slot inside each spoke */}
              <path
                d="M 156.5 130 L 155.2 99.5 L 164.8 99.5 L 163.5 130 Z"
                fill="#181B21"
              />
              {/* Subtle crisp milled face accent */}
              <path
                d="M 151.5 133 L 149.2 96.5 L 152.5 96.5 L 154 133 Z"
                fill="#FFFFFF"
                opacity="0.45"
              />
            </g>
          ))}

          {/* Oversized 6-lug rugged brushed truck hub */}
          <circle cx={CX} cy={CY} r="26.5" fill="url(#cp2d-silver)" />
          <circle cx={CX} cy={CY} r="23.2" fill="#23272F" />
          {spokes.map((angle) => {
            const [lx, ly] = polar(17.5, angle + 30);
            return (
              <circle
                key={angle}
                cx={lx}
                cy={ly}
                r="3.2"
                fill="#16191F"
                stroke="#DFE4EC"
                strokeWidth="1.6"
              />
            );
          })}
          <circle cx={CX} cy={CY} r="10.8" fill="url(#cp2d-silver)" stroke="#181B21" strokeWidth="1.6" />
          <circle cx={CX} cy={CY} r="6.2" fill="#C4CBD6" />
        </g>
      );
    }

    // 2: Sport Performance Gloss Piano-Black 5-Spoke Concave Rim (rimR = 85)
    case 2: {
      const spokes = [0, 72, 144, 216, 288];
      return (
        <g>
          {/* Deep-dish gloss black rim lip with sharp 2D metallic edge highlights */}
          <circle cx={CX} cy={CY} r="82.2" stroke="#22262E" strokeWidth="6.4" fill="none" />
          <circle cx={CX} cy={CY} r="85" stroke="#5D6675" strokeWidth="1.6" fill="none" />
          <circle cx={CX} cy={CY} r="79" stroke="#474F5E" strokeWidth="1.4" fill="none" />
          <circle cx={CX} cy={CY} r="74.5" stroke="#101216" strokeWidth="2.2" fill="none" />

          {/* 5 wide muscular concave piano-black spokes with crisp 2D edge bevels */}
          {spokes.map((angle) => (
            <g key={angle} transform={`rotate(${angle} ${CX} ${CY})`}>
              <path
                d="M 149.2 135 C 150.5 117, 151 99, 147.8 80.5 L 172.2 80.5 C 169 99, 169.5 117, 170.8 135 Z"
                fill="url(#cp2d-piano-black)"
                stroke="#5A6373"
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
              {/* Crisp glossy 2D center-spoke specular ridge */}
              <path
                d="M 155.2 130 L 154.6 84.5 L 159.4 84.5 L 159.2 130 Z"
                fill="#7D8799"
                opacity="0.32"
              />
            </g>
          ))}

          {/* Concave center hub with 5 high-contrast machined lug bolts & subtle yellow cap ring */}
          <circle cx={CX} cy={CY} r="28" fill="#1E222A" stroke="#5E6778" strokeWidth="1.8" />
          {spokes.map((angle) => {
            const [lx, ly] = polar(19.5, angle + 36);
            return (
              <circle
                key={angle}
                cx={lx}
                cy={ly}
                r="3.6"
                fill="#14171D"
                stroke="#CFD5DF"
                strokeWidth="1.8"
              />
            );
          })}
          <circle cx={CX} cy={CY} r="11.5" fill="#15181E" stroke="#FFD200" strokeWidth="2" />
          <circle cx={CX} cy={CY} r="6.8" fill="#2A303B" />
        </g>
      );
    }

    // 3: Touring Satin Bronze Honeycomb Mesh Rim (rimR = 82)
    case 3: {
      const sectors = Array.from({ length: 8 }, (_, i) => i * 45);
      const lugs = [45, 135, 225, 315];

      return (
        <g>
          {/* Outer bronze rim lip */}
          <circle cx={CX} cy={CY} r="79.5" stroke="url(#cp2d-bronze)" strokeWidth="5.4" fill="none" />
          <circle cx={CX} cy={CY} r="76.5" stroke="#7A5932" strokeWidth="1.3" fill="none" />

          {/* Mathematically exact 8-fold geometric honeycomb Y-mesh web */}
          <g stroke="url(#cp2d-bronze)" strokeLinecap="round" strokeLinejoin="round" fill="none">
            {sectors.map((deg) => {
              const pHub = pt(24, deg);
              const pMid = pt(42, deg);
              const pBranchL = pt(60, deg - 14);
              const pBranchR = pt(60, deg + 14);
              const pRimLL = pt(78, deg - 22.5);
              const pRimLR = pt(78, deg - 6.5);
              const pRimRL = pt(78, deg + 6.5);
              const pRimRR = pt(78, deg + 22.5);
              const pDiamondOuter = pt(78, deg);

              return (
                <g key={deg}>
                  {/* Primary hub root */}
                  <path d={`M ${pHub} L ${pMid}`} strokeWidth="4.6" />
                  {/* First Y-split creating inner honeycombs */}
                  <path d={`M ${pMid} L ${pBranchL}`} strokeWidth="3.9" />
                  <path d={`M ${pMid} L ${pBranchR}`} strokeWidth="3.9" />
                  {/* Outer secondary Y-web anchoring to the rim lip */}
                  <path d={`M ${pBranchL} L ${pRimLL}`} strokeWidth="3.5" />
                  <path d={`M ${pBranchL} L ${pRimLR}`} strokeWidth="3.5" />
                  <path d={`M ${pBranchR} L ${pRimRL}`} strokeWidth="3.5" />
                  <path d={`M ${pBranchR} L ${pRimRR}`} strokeWidth="3.5" />
                  {/* Bridging outer diamond strut linking adjacent branches */}
                  <path d={`M ${pBranchL} L ${pDiamondOuter} L ${pBranchR}`} strokeWidth="2.8" opacity="0.92" />
                </g>
              );
            })}
          </g>

          {/* Subtle warm inner mesh highlight strokes */}
          <g stroke="#E6C394" strokeWidth="0.9" strokeLinecap="round" opacity="0.45" fill="none">
            {sectors.map((deg) => (
              <path
                key={`hi-${deg}`}
                d={`M ${pt(26, deg)} L ${pt(42, deg)} L ${pt(60, deg - 14)} M ${pt(42, deg)} L ${pt(60, deg + 14)}`}
              />
            ))}
          </g>

          {/* Satin bronze 4-lug center hub */}
          <circle cx={CX} cy={CY} r="24.5" fill="url(#cp2d-bronze)" />
          <circle cx={CX} cy={CY} r="21.5" stroke="#856137" strokeWidth="1.2" fill="none" />
          {lugs.map((angle) => {
            const [lx, ly] = polar(16.5, angle);
            return (
              <circle
                key={angle}
                cx={lx}
                cy={ly}
                r="3.3"
                fill="#1C1F25"
                stroke="#E4C192"
                strokeWidth="1.3"
              />
            );
          })}
          <circle cx={CX} cy={CY} r="10.8" fill="#A97F4B" stroke="#E2BE8E" strokeWidth="1.8" />
        </g>
      );
    }

    // 4: Heavy Off-Road Matte Bronze Split 5-Spoke V-Star Rim (rimR = 74)
    case 4:
    default: {
      const spokes = [0, 72, 144, 216, 288];
      const lugs = [36, 126, 216, 306];
      return (
        <g>
          {/* Heavy off-road bronze outer lip */}
          <circle cx={CX} cy={CY} r="71.2" stroke="url(#cp2d-bronze)" strokeWidth="5.8" fill="none" />
          <circle cx={CX} cy={CY} r="67.5" stroke="#74532E" strokeWidth="1.5" fill="none" />

          {/* 5 aggressive bent twin-rail off-road V-star bronze spokes */}
          {spokes.map((angle) => (
            <g key={angle} transform={`rotate(${angle} ${CX} ${CY})`}>
              {/* Left angular dog-leg bronze rail */}
              <path
                d="M 151.5 137 L 150.2 114 L 143.2 89.5 L 151.4 89.5 L 156.8 113 L 157.5 137 Z"
                fill="url(#cp2d-bronze)"
              />
              {/* Right angular dog-leg bronze rail */}
              <path
                d="M 168.5 137 L 169.8 114 L 176.8 89.5 L 168.6 89.5 L 163.2 113 L 162.5 137 Z"
                fill="url(#cp2d-bronze)"
              />
              {/* Subtle crisp chamfer highlight along each twin rail */}
              <path
                d="M 153.5 135 L 152.5 113.5 L 146.5 91.5"
                stroke="#E8C699"
                strokeWidth="1.15"
                fill="none"
                opacity="0.55"
              />
              <path
                d="M 166.5 135 L 167.5 113.5 L 173.5 91.5"
                stroke="#E8C699"
                strokeWidth="1.15"
                fill="none"
                opacity="0.55"
              />
            </g>
          ))}

          {/* Rugged matte bronze center hub + 4 deep lug pockets */}
          <circle cx={CX} cy={CY} r="25" fill="url(#cp2d-bronze)" />
          <circle cx={CX} cy={CY} r="21.8" stroke="#7E5C35" strokeWidth="1.4" fill="none" />
          {lugs.map((angle) => {
            const [lx, ly] = polar(16.8, angle);
            return (
              <circle
                key={angle}
                cx={lx}
                cy={ly}
                r="3.4"
                fill="#191C22"
                stroke="#DFB988"
                strokeWidth="1.4"
              />
            );
          })}
          <circle cx={CX} cy={CY} r="10.8" fill="#9D7443" stroke="#E4C191" strokeWidth="1.8" />
          <circle cx={CX} cy={CY} r="6.2" fill="#B68B55" />
        </g>
      );
    }
  }
};
