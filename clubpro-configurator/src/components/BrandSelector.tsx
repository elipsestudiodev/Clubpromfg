import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { ApiBrandBySlugResponse } from '../services/clubProApi';
import { useClubProData } from '../context/ClubProDataContext';

import clubCarLogo from '../assets/logo-clubcar.webp';
import ezgoLogo from '../assets/logo-ezgo.webp';
import yamahaLogo from '../assets/logo-yamaha.webp';

import brandClubCarPhoto from '../assets/brand-clubcar.webp';
import brandEzgoPhoto from '../assets/brand-ezgo.webp';
import brandYamahaPhoto from '../assets/brand-yamaha.webp';

import cart01 from '../assets/cart1.webp';
import cart02 from '../assets/cart2.webp';
import cart03 from '../assets/cart3.webp';
import cart04 from '../assets/cart4.webp';
import cart05 from '../assets/cart5.webp';
import cart06 from '../assets/cart6.jpg';

export interface BrandOption {
  id: string;
  /** Live backend model IDs associated with this 3D cart model for product/price/stock lookup */
  apiModelIds?: number[];
  /** Exact Unreal Engine 3D cart identifier ('ClubCar' | 'Carryall' | 'EZGO' | 'Liberty' | 'Yamaha' | 'Umax') */
  name: string;
  modelTitle?: string;
  logo: string;
  cartImage: string;
  altText: string;
  shareId?: string;
}

export interface CartModelItem {
  id: string;
  /** Live backend model IDs associated with this 3D cart model for product/price/stock lookup */
  apiModelIds?: number[];
  aliases?: string[];
  /** Exact Unreal Engine 3D cart identifier */
  name: string;
  shortLabel?: string;
  modelTitle: string;
  cartImage: string;
  altText: string;
  shareId?: string;
}

export interface BrandGroup {
  id: string;
  apiBrandId?: number;
  apiSlug: string;
  name: string;
  displayName: string;
  logo: string;
  cardPhoto: string;
  models: CartModelItem[];
}

export function slugifyModelName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Keeps the exact 6 curated 3D configurator models intact while syncing
 * their live backend `apiModelIds` from `GET /api/brands/slug/{slug}`.
 */
export function syncApiModelIdsIntoGroup(
  baseGroup: BrandGroup,
  apiBrand: ApiBrandBySlugResponse
): BrandGroup {
  if (!Array.isArray(apiBrand.models) || apiBrand.models.length === 0) {
    return { ...baseGroup, apiBrandId: apiBrand.id };
  }

  const updatedModels = baseGroup.models.map((localModel) => {
    const matchedIds: number[] = [];

    for (const apiMod of apiBrand.models) {
      const m = apiMod.name.trim().toLowerCase();

      if (localModel.id === 'club-car') {
        if (m.includes('precedent') || m.includes('onward')) matchedIds.push(apiMod.id);
      } else if (localModel.id === 'carryall') {
        if (m.includes('carryall')) matchedIds.push(apiMod.id);
      } else if (localModel.id === 'ezgo') {
        if (m.includes('rxv') || m.includes('txt') || m.includes('express')) {
          matchedIds.push(apiMod.id);
        }
      } else if (localModel.id === 'liberty') {
        if (m.includes('liberty')) matchedIds.push(apiMod.id);
      } else if (localModel.id === 'yamaha') {
        if (!m.includes('umax')) matchedIds.push(apiMod.id);
      } else if (localModel.id === 'umax') {
        if (m.includes('umax')) matchedIds.push(apiMod.id);
      }
    }

    const finalIds =
      matchedIds.length > 0
        ? Array.from(new Set(matchedIds))
        : localModel.apiModelIds || [];

    return {
      ...localModel,
      apiModelIds: finalIds,
      aliases: Array.from(
        new Set([...(localModel.aliases || []), ...finalIds.map((id) => String(id))])
      ),
    };
  });

  return {
    ...baseGroup,
    apiBrandId: apiBrand.id,
    apiSlug: apiBrand.slug || baseGroup.apiSlug,
    models: updatedModels,
  };
}

export const BRAND_GROUPS: BrandGroup[] = [
  {
    id: 'club-car',
    apiBrandId: 1,
    apiSlug: 'ClubCar',
    name: 'ClubCar',
    displayName: 'Club Car',
    logo: clubCarLogo,
    cardPhoto: brandClubCarPhoto,
    models: [
      {
        id: 'club-car',
        apiModelIds: [17],
        aliases: ['club-car', 'clubcar', 'precedent', '17'],
        name: 'ClubCar',
        shortLabel: 'Precedent',
        modelTitle: 'Club Car Onward / Precedent',
        cartImage: cart01,
        altText: 'Club Car Onward / Precedent Golf Cart',
        shareId: '',
      },
      {
        id: 'carryall',
        apiModelIds: [18, 19],
        aliases: ['carryall', 'carryall-502', '18', '19'],
        name: 'Carryall',
        shortLabel: 'Carryall',
        modelTitle: 'Club Car Carryall',
        cartImage: cart04,
        altText: 'Club Car Carryall Golf Cart',
        shareId: '',
      },
    ],
  },
  {
    id: 'ezgo',
    apiBrandId: 3,
    apiSlug: 'E-Z-GO',
    name: 'EZGO',
    displayName: 'EZGO',
    logo: ezgoLogo,
    cardPhoto: brandEzgoPhoto,
    models: [
      {
        id: 'ezgo',
        apiModelIds: [23, 24],
        aliases: ['ezgo', 'e-z-go', 'rxv', 'txt', '23', '24'],
        name: 'EZGO',
        shortLabel: 'Express / RXV',
        modelTitle: 'EZGO Express RXV',
        cartImage: cart02,
        altText: 'EZGO Express RXV Golf Cart',
        shareId: '',
      },
      {
        id: 'liberty',
        apiModelIds: [],
        aliases: ['liberty'],
        name: 'Liberty',
        shortLabel: 'Liberty',
        modelTitle: 'EZGO Liberty',
        cartImage: cart06,
        altText: 'EZGO Liberty Golf Cart',
        shareId: '',
      },
    ],
  },
  {
    id: 'yamaha',
    apiBrandId: 4,
    apiSlug: 'Yamaha',
    name: 'Yamaha',
    displayName: 'Yamaha',
    logo: yamahaLogo,
    cardPhoto: brandYamahaPhoto,
    models: [
      {
        id: 'yamaha',
        apiModelIds: [26, 28, 27, 25],
        aliases: ['yamaha', 'drive-drive2', 'drive2', 'drive', '26', '28', '27', '25'],
        name: 'Yamaha',
        shortLabel: 'Drive2',
        modelTitle: 'Yamaha Drive2',
        cartImage: cart03,
        altText: 'Yamaha Drive2 Golf Cart',
        shareId: '',
      },
      {
        id: 'umax',
        apiModelIds: [29],
        aliases: ['umax', '29'],
        name: 'Umax',
        shortLabel: 'Umax',
        modelTitle: 'Yamaha Umax',
        cartImage: cart05,
        altText: 'Yamaha Umax Golf Cart',
        shareId: '',
      },
    ],
  },
];

export function resolveModelFromGroups(
  groups: BrandGroup[],
  param?: string | null
): { group: BrandGroup; model: CartModelItem } {
  const fallbackGroup = groups[0] || BRAND_GROUPS[0];
  const fallbackModel = fallbackGroup.models[0];
  if (!param) return { group: fallbackGroup, model: fallbackModel };

  const raw = param.trim().toLowerCase().replace(/\+/g, ' ');
  const slug = slugifyModelName(raw);

  for (const group of groups) {
    for (const mod of group.models) {
      if (
        mod.id.toLowerCase() === raw ||
        mod.id.toLowerCase() === slug ||
        mod.name.toLowerCase() === raw ||
        (mod.shortLabel && slugifyModelName(mod.shortLabel) === slug) ||
        mod.apiModelIds?.some((id) => String(id) === raw) ||
        mod.aliases?.some((a) => a.toLowerCase() === raw || a.toLowerCase() === slug)
      ) {
        return { group, model: mod };
      }
    }
  }

  if (slug.includes('carryall')) {
    const g = groups[0] || fallbackGroup;
    return { group: g, model: g.models.find((m) => m.id === 'carryall') || g.models[0] };
  }
  if (slug.includes('liberty')) {
    const g = groups.find((x) => x.id === 'ezgo') || fallbackGroup;
    return { group: g, model: g.models.find((m) => m.id === 'liberty') || g.models[0] };
  }
  if (slug.includes('umax')) {
    const g = groups.find((x) => x.id === 'yamaha') || fallbackGroup;
    return { group: g, model: g.models.find((m) => m.id === 'umax') || g.models[0] };
  }
  if (slug.includes('ezgo') || slug.includes('rxv') || slug.includes('txt')) {
    const g = groups.find((x) => x.id === 'ezgo') || fallbackGroup;
    return { group: g, model: g.models[0] };
  }
  if (slug.includes('yamaha') || slug.includes('drive')) {
    const g = groups.find((x) => x.id === 'yamaha') || fallbackGroup;
    return { group: g, model: g.models[0] };
  }

  return { group: fallbackGroup, model: fallbackModel };
}

export const getBrandGroupByModelId = (modelIdOrParam?: string | null): BrandGroup =>
  resolveModelFromGroups(BRAND_GROUPS, modelIdOrParam).group;

export const BRAND_OPTIONS: BrandOption[] = BRAND_GROUPS.flatMap((group) =>
  group.models.map((m) => ({
    id: m.id,
    apiModelIds: m.apiModelIds,
    name: m.name,
    modelTitle: m.modelTitle,
    logo: group.logo,
    cartImage: m.cartImage,
    altText: m.altText,
    shareId: m.shareId,
  }))
);

export const getBrandByParam = (param?: string | null): BrandOption => {
  const { group, model } = resolveModelFromGroups(BRAND_GROUPS, param);
  return {
    id: model.id,
    apiModelIds: model.apiModelIds,
    name: model.name,
    modelTitle: model.modelTitle,
    logo: group.logo,
    cartImage: model.cartImage,
    altText: model.altText,
    shareId: model.shareId,
  };
};

interface BrandSelectorProps {
  onSelectBrand?: (brand: BrandOption) => void;
  selectedBrandId?: string;
}

export const BrandSelector: React.FC<BrandSelectorProps> = ({
  onSelectBrand,
  selectedBrandId: externalSelectedBrandId,
}) => {
  const navigate = useNavigate();
  const { brandGroups } = useClubProData();

  const [focusedBrandId, setFocusedBrandId] = useState<string>(() => {
    if (externalSelectedBrandId) {
      const found = BRAND_GROUPS.find(
        (g) =>
          g.id === externalSelectedBrandId ||
          g.models.some((m) => m.id === externalSelectedBrandId)
      );
      if (found) return found.id;
    }
    return 'club-car';
  });

  useEffect(() => {
    document.title = 'Choose Your Brand | Club Pro Configurator';
  }, []);

  const handleContinue = (group: BrandGroup) => {
    const primaryModel = group.models[0];
    const option: BrandOption = {
      id: primaryModel.id,
      apiModelIds: primaryModel.apiModelIds,
      name: primaryModel.name,
      modelTitle: primaryModel.modelTitle,
      logo: group.logo,
      cartImage: primaryModel.cartImage,
      altText: primaryModel.altText,
      shareId: primaryModel.shareId,
    };
    if (onSelectBrand) {
      onSelectBrand(option);
    } else {
      navigate(`/product/${primaryModel.id}`, { state: { showExperienceLoading: true } });
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const currentIdx = brandGroups.findIndex((g) => g.id === focusedBrandId);
      if (e.key === 'ArrowLeft') {
        const prevIdx = (currentIdx - 1 + brandGroups.length) % brandGroups.length;
        setFocusedBrandId(brandGroups[prevIdx].id);
      } else if (e.key === 'ArrowRight') {
        const nextIdx = (currentIdx + 1) % brandGroups.length;
        setFocusedBrandId(brandGroups[nextIdx].id);
      } else if (e.key === 'Enter') {
        handleContinue(brandGroups[currentIdx] || brandGroups[0]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedBrandId, brandGroups]);

  return (
    <main className="relative flex-1 min-h-0 h-full w-full flex flex-col bg-white overflow-y-auto thin-scrollbar select-none">
      {/* Main Centered Brand Selection Content */}
      <div className="flex-1 flex flex-col items-center justify-center px-5 sm:px-8 md:px-12 lg:px-16 py-7 sm:py-9 md:py-10 w-full max-w-[1280px] mx-auto">
        {/* Decorative Eyebrow Flanked by Thin Yellow Lines */}
        <div className="flex items-center justify-center gap-4 sm:gap-5 mb-2.5 sm:mb-3">
          <span className="w-12 sm:w-20 h-[1.5px] bg-[#FFD200] rounded-full" aria-hidden="true" />
          <span className="text-[11px] sm:text-[12px] font-medium uppercase tracking-[0.24em] text-[#1f242c] whitespace-nowrap">
            BUILD YOUR GOLF CART
          </span>
          <span className="w-12 sm:w-20 h-[1.5px] bg-[#FFD200] rounded-full" aria-hidden="true" />
        </div>

        {/* Heading: Choose Your Brand */}
        <h1 className="text-center text-[clamp(2.1rem,3.9vw,3.35rem)] font-semibold tracking-[-0.02em] leading-[1.12] text-[#111418] mb-2.5 sm:mb-3">
          Choose <span className="text-[#FFD200]">Your Brand</span>
        </h1>

        {/* Subtitle */}
        <p className="text-center text-[13.5px] sm:text-[15px] md:text-[16px] text-[#2b303a] font-normal max-w-[520px] mb-8 sm:mb-10 lg:mb-12">
          Select a golf cart brand to start your custom build.
        </p>

        {/* 3 Large Full-Bleed Rounded Photo Brand Cards */}
        <section
          className="w-full grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-7 lg:gap-9 max-w-[1160px]"
          aria-label="Golf Cart Brands"
        >
          {brandGroups.map((group) => (
            <button
              key={group.id}
              id={`brand-card-${group.id}`}
              type="button"
              onMouseEnter={() => setFocusedBrandId(group.id)}
              onClick={() => handleContinue(group)}
              aria-label={`Start building your ${group.displayName} golf cart`}
              className="group relative w-full rounded-[24px] bg-white flex flex-col text-left transition-all duration-250 cursor-pointer outline-none border border-[#eceef2] shadow-[0_6px_26px_rgba(17,20,24,0.05)] hover:border-[#FFD200] focus-visible:border-[#FFD200] hover:shadow-[0_18px_42px_rgba(17,20,24,0.11)] hover:-translate-y-1 overflow-hidden"
            >
              {/* Full-Bleed Tall Outdoor Golf Cart Photo */}
              <div className="relative w-full aspect-[1.08/1] rounded-[24px] overflow-hidden bg-[#f3f4f6]">
                <img
                  src={group.cardPhoto}
                  alt={`${group.displayName} golf cart`}
                  className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />
              </div>

              {/* Generous White Bottom Bar: Brand Logo Left + Yellow Circle Arrow Right */}
              <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5 lg:px-7 lg:py-6 bg-white">
                <div className="h-10 sm:h-11 lg:h-12 flex items-center min-w-0">
                  <img
                    src={group.logo}
                    alt={`${group.displayName} logo`}
                    className={`w-auto object-contain object-left ${
                      group.id === 'yamaha'
                        ? 'h-[28px] sm:h-[32px] lg:h-[35px] max-w-[175px]'
                        : 'h-[36px] sm:h-[40px] lg:h-[45px] max-w-[165px]'
                    }`}
                  />
                </div>

                <span
                  className="w-10 h-10 sm:w-11 sm:h-11 lg:w-12 lg:h-12 rounded-full bg-[#FFD200] group-hover:bg-[#F2C400] text-[#111418] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                >
                  <ArrowRight className="w-[18px] h-[18px] sm:w-5 sm:h-5 stroke-[2.1]" />
                </span>
              </div>
            </button>
          ))}
        </section>
      </div>
    </main>
  );
};

export default BrandSelector;
