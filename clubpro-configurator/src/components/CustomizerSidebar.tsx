import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, Lock, Package } from 'lucide-react';
import {
  ACCESSORY_OPTIONS,
  BILLING_QUANTITY_PER_ITEM,
  DEFAULT_ENCLOSURE_IMG,
  ENCLOSURE_IMAGE_MAP,
  type AccessoryOption,
} from '../data/customizerConfig';
import type { BrandGroup, CartModelItem } from './BrandSelector';
import type { CartEnclosureConfig, EnclosureColorConfig } from '../data';

const formatUsd = (amount: number): string =>
  `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function getShortEnclosureLabel(enc: CartEnclosureConfig): string {
  const n = enc.name;
  if (/3\s*x\s*4/i.test(n)) return '3 x 4';
  if (/4[-\s]?sided/i.test(n)) return '4-Sided';
  if (/rail/i.test(n)) return 'Rail Enclosure';
  if (/3[-\s]?sided/i.test(n)) return '3-Sided';
  if (/deluxe/i.test(n)) return 'Deluxe';
  if (/hoodie/i.test(n)) return 'Hoodie';
  if (/fin/i.test(n)) return 'Fin Enclosure';
  if (/hinged/i.test(n)) return 'Hinged';
  return (
    n
      .replace(/Club Car|Precedent|Carryall|EZGO|Express|RXV|Liberty|Yamaha|Drive2|Umax/gi, '')
      .trim() || n
  );
}

export interface CustomizerSidebarProps {
  activeBrandGroup: BrandGroup;
  brandGroups: BrandGroup[];
  currentModelId: string;
  onSwitchModel: (model: CartModelItem) => void;
  isSwitchingCart?: boolean;
  isLoadingCatalog?: boolean;
  enclosureOptions: CartEnclosureConfig[];
  selectedEnclosure: CartEnclosureConfig | null;
  onToggleEnclosure: (enc: CartEnclosureConfig, isSelected: boolean) => void;
  enclosureColorOptions: EnclosureColorConfig[];
  selectedEnclosureColor: EnclosureColorConfig;
  onSelectEnclosureColor: (trackIndex: number, color: EnclosureColorConfig) => void;
  accessoryOptions?: AccessoryOption[];
  selectedAccessories: string[];
  onToggleAccessory: (accessoryId: string) => void;
  cartTotalPrice: number;
  cartItemCount: number;
  onOpenBuildSummary: () => void;
  onProceedToCheckout?: () => void;
}

export const CustomizerSidebar: React.FC<CustomizerSidebarProps> = ({
  activeBrandGroup,
  brandGroups,
  currentModelId,
  onSwitchModel,
  isSwitchingCart = false,
  isLoadingCatalog = false,
  enclosureOptions,
  selectedEnclosure,
  onToggleEnclosure,
  enclosureColorOptions,
  selectedEnclosureColor,
  onSelectEnclosureColor,
  accessoryOptions = ACCESSORY_OPTIONS,
  selectedAccessories,
  onToggleAccessory,
  cartTotalPrice,
  cartItemCount,
  onOpenBuildSummary,
  onProceedToCheckout: _onProceedToCheckout,
}) => {
  void _onProceedToCheckout;
  const [isBrandDropdownOpen, setIsBrandDropdownOpen] = useState(false);
  const [showAllAccessories, setShowAllAccessories] = useState(false);
  const brandDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (brandDropdownRef.current && !brandDropdownRef.current.contains(e.target as Node)) {
        setIsBrandDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const displayedAccessories = showAllAccessories
    ? accessoryOptions
    : accessoryOptions.slice(0, 3);
  const hasMoreAccessories = accessoryOptions.length > 3;

  return (
    <aside className="hidden md:flex md:flex-none md:w-[390px] lg:w-[428px] xl:w-[456px] md:h-full bg-white border-l border-[#eceef2] flex-col z-20 shrink-0 select-none overflow-hidden">
      {/* Scrollable Configuration Area */}
      <div
        className={`flex-1 min-h-0 overflow-y-auto thin-scrollbar px-6 lg:px-7 pt-10 pb-5 transition-opacity ${
          isSwitchingCart ? 'pointer-events-none opacity-60' : ''
        }`}
      >
        {/* Breadcrumb: Home / Brand / Configure */}
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-[12px] font-medium text-[#8a909b] mb-2"
        >
          <Link to="/" className="hover:text-[#111418] transition-colors">
            Home
          </Link>
          <span className="text-[#cbd0d8]">/</span>
          <Link to="/brands" className="hover:text-[#111418] transition-colors">
            {activeBrandGroup.displayName}
          </Link>
          <span className="text-[#cbd0d8]">/</span>
          <span className="text-[#5B6270]">Configure</span>
        </nav>

        {/* Heading: Build Your ClubCar */}
        <h1 className="text-[26px] lg:text-[29px] font-bold tracking-[-0.015em] leading-[1.16] text-[#111418]">
          Build Your <span className="text-[#FFD200]">{activeBrandGroup.name}</span>
        </h1>
        <p className="text-[12.5px] text-[#5B6270] mt-1.5 mb-6">
          Customize your enclosure and accessories.
        </p>

        <div className="space-y-6">
          {/* =================================================================
              SECTION 1: MODEL
              ================================================================= */}
          <section>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-[13.5px] font-semibold text-[#111418]">Model</h2>

              <div className="relative" ref={brandDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsBrandDropdownOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#6b7280] hover:text-[#111418] px-2 py-0.5 rounded-md hover:bg-[#f3f4f6] transition-colors cursor-pointer"
                  aria-expanded={isBrandDropdownOpen}
                >
                  <span>Switch Brand</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      isBrandDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isBrandDropdownOpen && (
                  <div className="absolute right-0 mt-1.5 w-44 rounded-xl bg-white border border-[#e5e7eb] shadow-[0_12px_30px_rgba(17,20,24,0.12)] py-1.5 z-40">
                    {brandGroups.map((group) => {
                      const isActiveGroup = group.id === activeBrandGroup.id;
                      return (
                        <button
                          key={group.id}
                          type="button"
                          onClick={() => {
                            setIsBrandDropdownOpen(false);
                            if (!isActiveGroup) {
                              onSwitchModel(group.models[0]);
                            }
                          }}
                          className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                            isActiveGroup
                              ? 'bg-[#FFF9DB] font-semibold text-[#111418]'
                              : 'text-[#374151] hover:bg-[#f9fafb]'
                          }`}
                        >
                          <span>{group.displayName}</span>
                          {isActiveGroup && (
                            <span className="w-2 h-2 rounded-full bg-[#FFD200]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {activeBrandGroup.models.map((model) => {
                const isSelected = model.id.toLowerCase() === currentModelId.toLowerCase();
                return (
                  <button
                    key={model.id}
                    id={`model-pill-${model.id}`}
                    type="button"
                    onClick={() => onSwitchModel(model)}
                    aria-pressed={isSelected}
                    className={`px-5 py-2 rounded-full text-[12.5px] font-medium transition-all duration-150 cursor-pointer border ${
                      isSelected
                        ? 'bg-[#FFD200] border-[#FFD200] text-[#111418] font-semibold shadow-[0_3px_10px_rgba(255,210,0,0.3)]'
                        : 'bg-white border-[#eceef2] text-[#374151] hover:border-[#FFD200] hover:text-[#111418]'
                    }`}
                  >
                    {model.shortLabel || model.name}
                  </button>
                );
              })}
            </div>
          </section>

          {/* =================================================================
              SECTION 2: ENCLOSURE
              ================================================================= */}
          <section>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-[13.5px] font-semibold text-[#111418]">Enclosure</h2>
              {selectedEnclosure ? (
                <span className="text-[11px] font-medium text-[#5B6270] truncate max-w-[210px]">
                  {selectedEnclosure.name}
                </span>
              ) : (
                <span className="text-[11px] text-[#9ca3af]">Optional</span>
              )}
            </div>

            {isLoadingCatalog ? (
              <div className="grid grid-cols-3 gap-3" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-[118px] rounded-[14px] border border-[#eceef2] bg-[#f7f8fa] animate-pulse"
                  />
                ))}
              </div>
            ) : enclosureOptions.length === 0 ? (
              <div className="rounded-[12px] border border-dashed border-[#e5e7eb] bg-[#fafafa] px-3.5 py-4 text-center text-[12px] text-[#6b7280]">
                No in-stock enclosures available for this model.
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                {enclosureOptions.map((enc) => {
                  const isSelected = selectedEnclosure?.id === enc.id;
                  const activeEnc = isSelected && selectedEnclosure ? selectedEnclosure : enc;
                  const fallbackSrc =
                    ENCLOSURE_IMAGE_MAP[activeEnc.imageKey || ''] ||
                    ENCLOSURE_IMAGE_MAP[activeEnc.unrealId || activeEnc.id] ||
                    DEFAULT_ENCLOSURE_IMG;
                  const thumbSrc = activeEnc.imageUrl || fallbackSrc;

                  return (
                    <button
                      key={enc.id}
                      id={`enclosure-card-${enc.id}`}
                      type="button"
                      title={`${activeEnc.name} — ${formatUsd(activeEnc.price)}`}
                      aria-pressed={isSelected}
                      onClick={() => onToggleEnclosure(enc, isSelected)}
                      className={`group relative rounded-[14px] p-2.5 pt-3.5 pb-2.5 flex flex-col items-center text-center transition-all duration-200 cursor-pointer bg-white border ${
                        isSelected
                          ? 'border-[#FFD200] ring-1 ring-[#FFD200]/50 shadow-[0_6px_16px_rgba(255,210,0,0.16)]'
                          : 'border-[#eceef2] hover:border-[#FFD200]/75 hover:shadow-[0_4px_12px_rgba(17,20,24,0.05)]'
                      }`}
                    >
                      <span
                        className={`absolute top-2 right-2 w-[18px] h-[18px] rounded-full flex items-center justify-center transition-all ${
                          isSelected
                            ? 'bg-[#FFD200] text-[#111418] shadow-xs'
                            : 'border border-[#d1d5db] bg-white group-hover:border-[#FFD200]'
                        }`}
                      >
                        {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </span>

                      <div className="w-full h-[56px] flex items-center justify-center mb-2 px-1">
                        <img
                          src={thumbSrc}
                          alt={activeEnc.name}
                          onError={(e) => {
                            if (e.currentTarget.src !== fallbackSrc) {
                              e.currentTarget.src = fallbackSrc;
                            }
                          }}
                          className="max-h-[52px] max-w-full object-contain rounded transition-transform duration-200 group-hover:scale-105"
                        />
                      </div>

                      <span className="text-[11.5px] font-medium text-[#111418] leading-tight line-clamp-1 w-full">
                        {getShortEnclosureLabel(activeEnc)}
                      </span>
                      <span className="text-[10.5px] font-semibold text-[#6b7280] mt-0.5 tabular-nums">
                        ${activeEnc.price} <span className="font-normal text-[#9ca3af]">/ea</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* =================================================================
              SECTION 3: COLOR / FABRIC
              ================================================================= */}
          {enclosureColorOptions.length > 0 && (
            <section>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-[13.5px] font-semibold text-[#111418]">Color / Fabric</h2>
                {!selectedEnclosure && (
                  <span className="text-[11px] text-[#9ca3af]">Select an enclosure to apply</span>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 py-0.5">
                <div className="flex items-center flex-wrap gap-3">
                  {enclosureColorOptions.map((color, idx) => {
                    const isSelected = selectedEnclosureColor?.id === color.id;
                    return (
                      <button
                        key={color.id}
                        id={`enc-color-swatch-${color.id}`}
                        type="button"
                        title={color.name}
                        aria-label={`Select ${color.name} fabric`}
                        aria-pressed={isSelected}
                        onClick={() => onSelectEnclosureColor(idx, color)}
                        className={`relative w-[26px] h-[26px] rounded-full transition-all duration-150 cursor-pointer shrink-0 border ${
                          isSelected
                            ? 'ring-2 ring-[#FFD200] ring-offset-2 border-[#111418]/20 scale-105'
                            : 'border-black/15 hover:scale-110'
                        }`}
                        style={
                          color.imageSrc
                            ? {
                                backgroundImage: `url(${color.imageSrc})`,
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                              }
                            : { backgroundColor: color.hex }
                        }
                      />
                    );
                  })}
                </div>

                <span
                  id="active-enclosure-color-name"
                  className="shrink-0 text-[13px] font-medium text-[#111418] max-w-[110px] truncate text-right"
                >
                  {selectedEnclosureColor?.name || ''}
                </span>
              </div>
            </section>
          )}

          {/* =================================================================
              SECTION 4: ACCESSORIES
              ================================================================= */}
          <section>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-[13.5px] font-semibold text-[#111418]">Accessories</h2>
              {hasMoreAccessories && (
                <button
                  type="button"
                  onClick={() => setShowAllAccessories((prev) => !prev)}
                  className="text-[11.5px] font-medium text-[#5B6270] hover:text-[#111418] transition-colors cursor-pointer"
                >
                  {showAllAccessories ? 'Show less' : `View all (${accessoryOptions.length})`}
                </button>
              )}
            </div>

            {isLoadingCatalog ? (
              <div className="grid grid-cols-3 gap-3" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-[118px] rounded-[14px] border border-[#eceef2] bg-[#f7f8fa] animate-pulse"
                  />
                ))}
              </div>
            ) : displayedAccessories.length === 0 ? (
              <div className="rounded-[12px] border border-dashed border-[#e5e7eb] bg-[#fafafa] px-3.5 py-4 text-center text-[12px] text-[#6b7280]">
                No in-stock accessories available for this model.
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                {displayedAccessories.map((acc) => {
                  const isSelected = selectedAccessories.includes(acc.id);
                  const isDisabled = Boolean(acc.disabled);
                  const IconComp = acc.icon;

                  return (
                    <button
                      key={acc.id}
                      id={`accessory-card-${acc.id}`}
                      type="button"
                      disabled={isDisabled}
                      title={
                        isDisabled
                          ? `${acc.name} — Coming Soon`
                          : `${acc.name} — +${formatUsd(acc.price)}`
                      }
                      aria-pressed={isSelected}
                      onClick={() => !isDisabled && onToggleAccessory(acc.id)}
                      className={`group relative rounded-[14px] p-2.5 pt-3 pb-2.5 flex flex-col items-center text-center transition-all duration-200 bg-white border ${
                        isDisabled
                          ? 'border-[#eceef2] opacity-60 cursor-not-allowed'
                          : isSelected
                            ? 'border-[#FFD200] ring-1 ring-[#FFD200]/50 shadow-[0_6px_16px_rgba(255,210,0,0.16)] cursor-pointer'
                            : 'border-[#eceef2] hover:border-[#FFD200]/75 hover:shadow-[0_4px_12px_rgba(17,20,24,0.05)] cursor-pointer'
                      }`}
                    >
                      {isDisabled ? (
                        <span className="absolute top-2 right-2 w-[18px] h-[18px] rounded-full bg-[#f3f4f6] text-[#9ca3af] flex items-center justify-center">
                          <Lock className="w-2.5 h-2.5" />
                        </span>
                      ) : isSelected ? (
                        <span className="absolute top-2 right-2 w-[18px] h-[18px] rounded-full bg-[#FFD200] text-[#111418] flex items-center justify-center shadow-xs">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      ) : null}

                      <div className="w-full h-[48px] flex items-center justify-center mb-1.5 px-1">
                        {acc.image ? (
                          <img
                            src={acc.image}
                            alt={acc.name}
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className={`max-h-[44px] max-w-full object-contain rounded-md transition-transform duration-200 ${
                              isDisabled ? 'grayscale-[45%]' : 'group-hover:scale-105'
                            }`}
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-[#f3f4f6] text-[#5B6270] flex items-center justify-center">
                            <IconComp className="w-5 h-5" />
                          </div>
                        )}
                      </div>

                      <div className="w-full h-[28px] flex items-center justify-center overflow-hidden">
                        <span className="text-[11px] font-medium text-[#111418] leading-tight line-clamp-2 w-full">
                          {acc.name}
                        </span>
                      </div>
                      <span className="text-[10.5px] font-semibold text-[#6b7280] mt-0.5 tabular-nums">
                        {isDisabled ? (
                          'Soon'
                        ) : (
                          <>
                            ${acc.price} <span className="font-normal text-[#9ca3af]">/ea</span>
                          </>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* ===================================================================
          STICKY BOTTOM BUILD SUMMARY BAR
          =================================================================== */}
      <div className="px-6 lg:px-7 pt-3 pb-4 bg-white border-t border-[#f0f1f4] shrink-0">
        {/* Wholesale Quantity Pack Notice Strip */}
        <div className="flex items-center justify-between gap-2 mb-2.5 px-0.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#5B6270]">
            <Package className="w-3.5 h-3.5 text-[#D4A900] shrink-0" strokeWidth={2.1} />
            <span>
              Qty{' '}
              <strong className="font-semibold text-[#111418]">{BILLING_QUANTITY_PER_ITEM}</strong>{' '}
              per item billed
            </span>
          </span>
          {cartItemCount > 0 ? (
            <span
              id="sidebar-total-units"
              className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#FFF9DB] border border-[#FFD200]/75 text-[10.5px] font-semibold text-[#111418] tabular-nums shrink-0"
            >
              {cartItemCount * BILLING_QUANTITY_PER_ITEM} units
            </span>
          ) : (
            <span className="text-[10.5px] font-medium text-[#9ca3af] shrink-0">
              Pack of {BILLING_QUANTITY_PER_ITEM}
            </span>
          )}
        </div>

        <button
          type="button"
          id="btn-build-summary"
          onClick={onOpenBuildSummary}
          title="View itemized build summary"
          className="w-full rounded-[14px] bg-[#FFD200] hover:bg-[#F5C800] active:scale-[0.99] px-4 py-3 flex items-center justify-between gap-2 shadow-[0_8px_22px_rgba(255,210,0,0.3)] transition-all cursor-pointer"
        >
          <span className="flex items-center gap-1.5 text-left text-[#111418] shrink-0">
            <span className="text-[13.5px] font-semibold whitespace-nowrap">Build Summary</span>
            {cartItemCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#111418] text-[#FFD200] text-[10px] font-bold inline-flex items-center justify-center leading-none">
                {cartItemCount}
              </span>
            )}
          </span>

          <span
            id="sidebar-total-price"
            className="text-[17px] lg:text-[18.5px] font-bold text-[#111418] tracking-tight tabular-nums whitespace-nowrap"
          >
            {formatUsd(cartTotalPrice)}
          </span>
        </button>
      </div>
    </aside>
  );
};

export default CustomizerSidebar;
