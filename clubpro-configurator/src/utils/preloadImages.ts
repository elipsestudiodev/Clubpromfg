// Utility to preload core Club Pro images into browser cache for instant transitions

import clubProLogo from '../assets/clubpro-logo.webp';
import heroDesktop from '../assets/clubpro-hero-desktop.webp';
import heroMobile from '../assets/clubpro-hero-mobile.webp';
import brandClubCarPhoto from '../assets/brand-clubcar.webp';
import brandEzgoPhoto from '../assets/brand-ezgo.webp';
import brandYamahaPhoto from '../assets/brand-yamaha.webp';

import clubCarLogo from '../assets/logo-clubcar.webp';
import ezgoLogo from '../assets/logo-ezgo.webp';
import yamahaLogo from '../assets/logo-yamaha.webp';

import cart1 from '../assets/cart1.webp';
import cart2 from '../assets/cart2.webp';
import cart3 from '../assets/cart3.webp';
import cart4 from '../assets/cart4.webp';
import cart5 from '../assets/cart5.webp';
import cart6 from '../assets/cart6.jpg';

import cartEnclosure from '../assets/cart-enclosure.jpg';
import clubCarEnclosure from '../assets/ClubCar-enclosure.png';
import ezgoEnclosure from '../assets/ezgo-enclosure.png';
import libertyEnclosure from '../assets/liberty-enclosure.jpg';
import yamahaEnclosure from '../assets/yamaha-enclosure.png';
import cartCover from '../assets/cart_cover.png';
import tireCover from '../assets/tire_cover.png';

import decorativePlaid from '../assets/TrueTimber_Camo/webp/decorative_plaid_style_background_design_2809.webp';
import midnightPattern from '../assets/TrueTimber_Camo/webp/MIDNIGHT_Pattern.webp';
import riftPattern from '../assets/TrueTimber_Camo/webp/Rift_Pattern.webp';
import strataPattern from '../assets/TrueTimber_Camo/webp/Strata_Pattern.webp';

import card1Svg from '../assets/card-1.svg';
import card2Svg from '../assets/card-2.svg';
import card3Svg from '../assets/card-3.svg';
import card4Svg from '../assets/card-4.svg';
import card5Svg from '../assets/card-5.svg';
import card6Svg from '../assets/card-6.svg';

export const ALL_PRELOAD_IMAGES: string[] = [
  card1Svg,
  card2Svg,
  card3Svg,
  card4Svg,
  card5Svg,
  card6Svg,
  clubProLogo,
  heroDesktop,
  heroMobile,
  brandClubCarPhoto,
  brandEzgoPhoto,
  brandYamahaPhoto,
  clubCarLogo,
  ezgoLogo,
  yamahaLogo,
  cart1,
  cart2,
  cart3,
  cart4,
  cart5,
  cart6,
  cartEnclosure,
  clubCarEnclosure,
  ezgoEnclosure,
  libertyEnclosure,
  yamahaEnclosure,
  cartCover,
  tireCover,
  decorativePlaid,
  midnightPattern,
  riftPattern,
  strataPattern,
];

let hasPreloaded = false;

export function preloadAllImages(): Promise<void[]> {
  if (typeof window === 'undefined') return Promise.resolve([]);
  if (hasPreloaded) return Promise.resolve([]);
  hasPreloaded = true;

  const promises = ALL_PRELOAD_IMAGES.map((src) => {
    return new Promise<void>((resolve) => {
      const img = new Image();
      img.onload = () => resolve();
      img.onerror = () => resolve();
      img.src = src;
    });
  });

  return Promise.all(promises);
}
