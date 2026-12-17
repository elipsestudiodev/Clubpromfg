import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Lock, Package } from 'lucide-react';
import {
  ACCESSORY_OPTIONS,
  BILLING_QUANTITY_PER_ITEM,
  DEFAULT_ENCLOSURE_IMG,
  ENCLOSURE_IMAGE_MAP,
  type AccessoryOption,
} from '../data/customizerConfig';
import type { BrandGroup, CartModelItem } from './BrandSelector';
import type { CartEnclosureConfig, EnclosureColorConfig } from '../data';

type MobileSectionTab = 'model' | 'enclosure' | 'color' | 'accessories';

const formatUsd = (amount: number): string =>
  `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export interface MobileCustomizerBarProps {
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

const MOBILE_TABS: { id: MobileSectionTab; label: string }[] = [
  { id: 'model', label: 'Model' },
  { id: 'enclosure', label: 'Enclosure' },
  { id: 'color', label: 'Color' },
  { id: 'accessories', label: 'Accessories' },
];

export const MobileCustomizerBar: React.FC<MobileCustomizerBarProps> = ({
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
  const [activeSection, setActiveSection] = useState<MobileSectionTab>('enclosure');
  const [isExpanded, setIsExpanded] = useState<boolean>(true);

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-[#e5e7eb] rounded-t-[20px] shadow-[0_-10px_30px_rgba(17,20,24,0.12)] select-none">
      {/* Top Drag/Expand Header + Section Tabs */}
      <div className="px-3 pt-2 pb-2 border-b border-[#f0f1f4]">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs font-bold text-[#111418] truncate">
              Build Your <span className="text-[#EAB800]">{activeBrandGroup.name}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#f3f4f6] text-[10.5px] font-semibold text-[#374151] cursor-pointer"
          >
            <span>{isExpanded ? 'Hide' : 'Customize'}</span>
            {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {MOBILE_TABS.map((tab) => {
            const isActive = activeSection === tab.id && isExpanded;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveSection(tab.id);
                  setIsExpanded(true);
                }}
                className={`py-1.5 px-2 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#FFD000] text-[#111418] shadow-xs'
                    : 'bg-[#f4f5f7] text-[#5B6270]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Expandable Active Section Content */}
      {isExpanded && (
        <div
          className={`px-3.5 py-3 max-h-[188px] overflow-y-auto thin-scrollbar transition-opacity ${
            isSwitchingCart ? 'pointer-events-none opacity-60' : ''
          }`}
        >
          {activeSection === 'model' && (
            <div className="space-y-3">
              {brandGroups.map((group) => (
                <div key={group.id} className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#6b7280] shrink-0">
                    {group.displayName}
                  </span>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {group.models.map((model) => {
                      const isSelected = model.id.toLowerCase() === currentModelId.toLowerCase();
                      return (
                        <button
                          key={model.id}
                          type="button"
                          onClick={() => onSwitchModel(model)}
                          className={`px-3 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#FFD000] border-[#FFD000] text-[#111418]'
                              : 'bg-white border-[#e5e7eb] text-[#374151]'
                          }`}
                        >
                          {model.shortLabel || model.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeSection === 'enclosure' && (
            isLoadingCatalog ? (
              <div className="flex gap-2.5 pb-1">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="shrink-0 w-[112px] h-[96px] rounded-xl border border-[#eceef2] bg-[#f7f8fa] animate-pulse"
                  />
                ))}
              </div>
            ) : enclosureOptions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#e5e7eb] bg-[#fafafa] px-3 py-3 text-center text-xs text-[#6b7280]">
                No in-stock enclosures available for this model.
              </div>
            ) : (
              <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {enclosureOptions.map((enc) => {
                  const isSelected = selectedEnclosure?.id === enc.id;
                  const fallbackSrc =
                    ENCLOSURE_IMAGE_MAP[enc.imageKey || ''] ||
                    ENCLOSURE_IMAGE_MAP[enc.unrealId || enc.id] ||
                    DEFAULT_ENCLOSURE_IMG;
                  const thumbSrc = enc.imageUrl || fallbackSrc;
                  return (
                    <button
                      key={enc.id}
                      type="button"
                      onClick={() => onToggleEnclosure(enc, isSelected)}
                      className={`relative shrink-0 w-[112px] rounded-xl p-2 pt-2.5 flex flex-col items-center text-center border bg-white cursor-pointer ${
                        isSelected ? 'border-[#FFD000] ring-1 ring-[#FFD000]/40' : 'border-[#e5e7eb]'
                      }`}
                    >
                      <span
                        className={`absolute top-1.5 right-1.5 w-4 h-4 rounded-full flex items-center justify-center ${
                          isSelected ? 'bg-[#FFD000] text-[#111418]' : 'border border-[#d1d5db]'
                        }`}
                      >
                        {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </span>
                      <img
                        src={thumbSrc}
                        alt={enc.name}
                        onError={(e) => {
                          if (e.currentTarget.src !== fallbackSrc) {
                            e.currentTarget.src = fallbackSrc;
                          }
                        }}
                        className="h-11 w-full object-contain mb-1 rounded"
                      />
                      <span className="text-[10.5px] font-semibold text-[#111418] line-clamp-1 w-full">
                        {enc.name}
                      </span>
                      <span className="text-[10px] text-[#6b7280] font-semibold tabular-nums">
                        ${enc.price} <span className="font-normal text-[#9ca3af]">/ea</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )
          )}

          {activeSection === 'color' && (
            enclosureColorOptions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#e5e7eb] bg-[#fafafa] px-3 py-3 text-center text-xs text-[#6b7280]">
                No fabric options available for this model.
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#111418]">
                    Selected: {selectedEnclosureColor?.name || ''}
                  </span>
                  {!selectedEnclosure && (
                    <span className="text-[#9ca3af]">Select enclosure to apply</span>
                  )}
                </div>
                <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1.5 px-0.5">
                  {enclosureColorOptions.map((color, idx) => {
                    const isSelected = selectedEnclosureColor?.id === color.id;
                    return (
                      <button
                        key={color.id}
                        type="button"
                        onClick={() => onSelectEnclosureColor(idx, color)}
                        className="flex flex-col items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <span
                          className={`w-8 h-8 rounded-full border ${
                            isSelected
                              ? 'ring-2 ring-[#FFD000] ring-offset-2 border-black/20'
                              : 'border-black/15'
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
                        <span className="text-[10px] font-medium text-[#4b525d]">{color.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )
          )}

          {activeSection === 'accessories' && (
            isLoadingCatalog ? (
              <div className="flex gap-2.5 pb-1">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="shrink-0 w-[108px] h-[96px] rounded-xl border border-[#eceef2] bg-[#f7f8fa] animate-pulse"
                  />
                ))}
              </div>
            ) : accessoryOptions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#e5e7eb] bg-[#fafafa] px-3 py-3 text-center text-xs text-[#6b7280]">
                No in-stock accessories available for this model.
              </div>
            ) : (
              <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {accessoryOptions.map((acc) => {
                const isSelected = selectedAccessories.includes(acc.id);
                const isDisabled = Boolean(acc.disabled);
                const IconComp = acc.icon;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => !isDisabled && onToggleAccessory(acc.id)}
                    className={`relative shrink-0 w-[108px] rounded-xl p-2 pt-2.5 flex flex-col items-center text-center border bg-white ${
                      isDisabled
                        ? 'border-[#eceef2] opacity-55'
                        : isSelected
                          ? 'border-[#FFD000] ring-1 ring-[#FFD000]/40 cursor-pointer'
                          : 'border-[#e5e7eb] cursor-pointer'
                    }`}
                  >
                    {isDisabled ? (
                      <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#f3f4f6] text-[#9ca3af] flex items-center justify-center">
                        <Lock className="w-2.5 h-2.5" />
                      </span>
                    ) : isSelected ? (
                      <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#FFD000] text-[#111418] flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    ) : null}

                    {acc.image ? (
                      <img
                        src={acc.image}
                        alt={acc.name}
                        className="h-10 w-full object-contain mb-1"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-[#f3f4f6] text-[#5B6270] flex items-center justify-center mb-1">
                        <IconComp className="w-4 h-4" />
                      </div>
                    )}
                    <span className="text-[10px] font-semibold text-[#111418] line-clamp-1 w-full">
                      {acc.name}
                    </span>
                    <span className="text-[10px] text-[#6b7280] font-semibold tabular-nums">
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
            )
          )}
        </div>
      )}

      {/* Sticky Bottom Yellow Build Summary Bar */}
      <div className="px-3.5 pt-2 pb-2.5 bg-white border-t border-[#f0f1f4]">
        <div className="flex items-center justify-between gap-2 mb-1.5 px-0.5">
          <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#5B6270]">
            <Package className="w-3 h-3 text-[#D4A900] shrink-0" strokeWidth={2.1} />
            <span>
              Qty <strong className="font-semibold text-[#111418]">{BILLING_QUANTITY_PER_ITEM}</strong> / item
            </span>
          </span>
          {cartItemCount > 0 && (
            <span className="text-[10px] font-semibold text-[#111418] bg-[#FFF9DB] border border-[#FFD200]/70 px-1.5 py-0.5 rounded-full tabular-nums">
              {cartItemCount * BILLING_QUANTITY_PER_ITEM} units
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onOpenBuildSummary}
          className="w-full rounded-[12px] bg-[#FFD000] hover:bg-[#F2C400] px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors"
        >
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#111418]">
            <span>Build Summary</span>
            {cartItemCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#111418] text-[#FFD000] text-[10px] font-bold inline-flex items-center justify-center">
                {cartItemCount}
              </span>
            )}
          </span>

          <span className="text-[15.5px] font-bold text-[#111418] tabular-nums">
            {formatUsd(cartTotalPrice)}
          </span>
        </button>
      </div>
    </div>
  );
};

export default MobileCustomizerBar;
