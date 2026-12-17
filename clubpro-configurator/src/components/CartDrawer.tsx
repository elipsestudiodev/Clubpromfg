import React, { useEffect } from 'react';
import { ArrowRight, Loader2, Package, ShoppingBag, Trash2, X } from 'lucide-react';
import type { BrandOption } from './BrandSelector';
import { BILLING_QUANTITY_PER_ITEM } from '../data/customizerConfig';

export interface ConfigurationSummaryItem {
  id: string;
  label: string;
  value: string;
  image?: string;
  colorHex?: string;
  quantity?: number;
  unitPrice?: number;
  priceLabel?: string;
  onRemove?: () => void;
}

const formatUsd = (amount: number): string =>
  `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  brand: BrandOption;
  modelTitle?: string;
  totalPrice: number;
  configurationItems: ConfigurationSummaryItem[];
  onProceedToCheckout?: () => void;
  isCheckingOut?: boolean;
  checkoutError?: string | null;
  onClearCart?: () => void;
  onSaveBuild?: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  brand,
  modelTitle,
  totalPrice,
  configurationItems,
  onProceedToCheckout,
  isCheckingOut = false,
  checkoutError = null,
  onClearCart,
  onSaveBuild: _onSaveBuild,
}) => {
  void _onSaveBuild;

  const billedItems = configurationItems.filter(
    (item) => typeof item.quantity === 'number' && item.quantity > 0
  );
  const totalUnits = billedItems.reduce((sum, item) => sum + (item.quantity || 0), 0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/45 backdrop-blur-[2px] z-50 transition-opacity duration-300 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-in Build Summary Drawer */}
      <aside
        className={`fixed top-0 right-0 h-full w-full max-w-[420px] sm:max-w-[444px] bg-white text-[#111418] z-50 flex flex-col border-l border-[#e5e7eb] transform transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isOpen
            ? 'translate-x-0 shadow-[-12px_0_36px_rgba(17,20,24,0.16)]'
            : 'translate-x-full shadow-none pointer-events-none'
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Build Summary"
      >
        {/* Top Accent Strip */}
        <div className="h-1.5 w-full bg-[#FFD000] shrink-0" />

        {/* Drawer Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e5e7eb] shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#FFF9DB] border border-[#FFD000]/50 text-[#111418] flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" strokeWidth={2.2} />
            </span>
            <div>
              <h2 className="text-[16px] font-bold text-[#111418] leading-tight">Build Summary</h2>
              <p className="text-[11.5px] text-[#6b7280] mt-0.5">{modelTitle || brand.name}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#f3f4f6] hover:bg-[#e5e7eb] text-[#111418] flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close build summary"
          >
            <X className="w-4 h-4" strokeWidth={2.2} />
          </button>
        </div>

        {/* Selected Vehicle Preview Banner */}
        <div className="px-5 pt-4 pb-2 shrink-0 space-y-2.5">
          <div className="rounded-xl bg-[#f8f9fa] border border-[#eceef2] p-3 flex items-center gap-3.5">
            <div className="w-16 h-12 rounded-lg bg-white border border-[#e5e7eb] flex items-center justify-center p-1 shrink-0">
              <img
                src={brand.cartImage}
                alt={modelTitle || brand.name}
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6b7280] block">
                Active Model
              </span>
              <span className="text-[13.5px] font-bold text-[#111418] truncate block">
                {modelTitle || brand.name}
              </span>
            </div>
            {onClearCart && configurationItems.length > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                className="text-[11px] font-semibold text-[#6b7280] hover:text-red-600 px-2 py-1 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {/* Standard Qty 12 Wholesale Pack Notice */}
          <div className="rounded-lg bg-[#FFF9DB]/80 border border-[#FFD200]/55 px-3 py-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#111418]">
              <Package className="w-3.5 h-3.5 text-[#C9A000] shrink-0" strokeWidth={2.2} />
              <span>
                Standard billing: <strong>Qty {BILLING_QUANTITY_PER_ITEM}</strong> per item
              </span>
            </span>
            {totalUnits > 0 && (
              <span className="text-[11px] font-bold text-[#111418] tabular-nums shrink-0">
                {totalUnits} units
              </span>
            )}
          </div>
        </div>

        {/* Itemized Selections */}
        <div className="flex-1 min-h-0 overflow-y-auto thin-scrollbar px-5 py-3 space-y-2.5">
          {configurationItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#d1d5db] bg-[#fafafa] p-7 text-center my-4">
              <div className="w-11 h-11 rounded-full bg-[#FFF9DB] text-[#111418] flex items-center justify-center mx-auto mb-3">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-[#111418] mb-1">No options selected yet</h3>
              <p className="text-xs text-[#6b7280] leading-relaxed">
                Select an enclosure, color/fabric, or accessories from the configurator panel to
                build your custom Club Pro setup.
              </p>
            </div>
          ) : (
            configurationItems.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[#e5e7eb] bg-white p-3 flex items-center gap-3 shadow-[0_2px_8px_rgba(17,20,24,0.03)]"
              >
                {item.image ? (
                  <div className="relative w-12 h-12 rounded-lg bg-[#f6f7f9] border border-[#eceef2] flex items-center justify-center p-1 shrink-0">
                    <img
                      src={item.image}
                      alt={item.value}
                      className="max-w-full max-h-full object-contain rounded"
                    />
                    {item.quantity && item.quantity > 1 && (
                      <span className="absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 rounded-full bg-[#111418] text-[#FFD200] text-[9.5px] font-bold flex items-center justify-center leading-none shadow-xs">
                        {item.quantity}
                      </span>
                    )}
                  </div>
                ) : item.colorHex ? (
                  <div
                    className="w-12 h-12 rounded-lg border border-black/15 shrink-0"
                    style={{ backgroundColor: item.colorHex }}
                  />
                ) : null}

                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6b7280] block">
                    {item.label}
                  </span>
                  <span className="text-[13px] font-semibold text-[#111418] leading-snug block truncate">
                    {item.value}
                  </span>
                  {item.quantity && item.unitPrice !== undefined && item.unitPrice > 0 && (
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#f3f4f6] border border-[#e5e7eb] text-[10px] font-semibold text-[#111418] tabular-nums">
                        Qty {item.quantity}
                      </span>
                      <span className="text-[11px] text-[#6b7280] tabular-nums">
                        × {formatUsd(item.unitPrice)} / ea
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.priceLabel && (
                    <span className="text-[13px] font-bold text-[#111418] tabular-nums">
                      {item.priceLabel}
                    </span>
                  )}
                  {item.onRemove && (
                    <button
                      type="button"
                      onClick={item.onRemove}
                      title={`Remove ${item.value}`}
                      aria-label={`Remove ${item.value}`}
                      className="p-1.5 rounded-lg text-[#9ca3af] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Totals & Actions */}
        <div className="px-5 py-4 bg-white border-t border-[#e5e7eb] shrink-0 space-y-3">
          {totalUnits > 0 && (
            <div className="flex items-center justify-between text-xs text-[#5B6270]">
              <span>Total Quantity</span>
              <span className="font-semibold text-[#111418] tabular-nums">
                {totalUnits} units ({billedItems.length} {billedItems.length === 1 ? 'item' : 'items'} ×{' '}
                {BILLING_QUANTITY_PER_ITEM})
              </span>
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
              Estimated Total
            </span>
            <span className="text-[22px] font-bold text-[#111418] tabular-nums">
              {formatUsd(totalPrice)}
            </span>
          </div>

          {checkoutError && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700">
              {checkoutError}
            </div>
          )}

          {onProceedToCheckout && (
            <button
              type="button"
              onClick={onProceedToCheckout}
              disabled={billedItems.length === 0 || isCheckingOut}
              className="w-full py-3.5 px-4 rounded-xl bg-[#FFD000] hover:bg-[#f0c400] text-[#111418] font-bold text-sm tracking-wide flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isCheckingOut ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Adding to Cart...
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" />
                  Add to Cart &amp; Checkout
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          )}
        </div>
      </aside>
    </>
  );
};

export default CartDrawer;
