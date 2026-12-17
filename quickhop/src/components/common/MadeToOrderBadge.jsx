import React from "react";

/**
 * Crisp vector "MADE TO ORDER" emblem (curved header + crossed ruler & scissors)
 * matching the official Club Pro Made-to-Order icon.
 */
export function MadeToOrderIcon({ className = "w-12 h-12" }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Made to Order"
    >
      <defs>
        <path id="mto-arc-qh" d="M 20,62 A 40,40 0 0,1 100,62" />
      </defs>
      <text
        fill="currentColor"
        fontSize="14.5"
        fontWeight="800"
        letterSpacing="1.2"
        fontFamily="'Barlow Condensed', 'Impact', 'Arial Narrow', sans-serif"
      >
        <textPath href="#mto-arc-qh" startOffset="50%" textAnchor="middle">
          MADE TO ORDER
        </textPath>
      </text>
      {/* Diagonal Ruler */}
      <g transform="rotate(42 62 66)">
        <rect
          x="33"
          y="55"
          width="58"
          height="19"
          rx="2"
          stroke="currentColor"
          strokeWidth="3.2"
          fill="white"
        />
        <line x1="43" y1="55" x2="43" y2="63" stroke="currentColor" strokeWidth="2.6" />
        <line x1="53" y1="55" x2="53" y2="61" stroke="currentColor" strokeWidth="2.6" />
        <line x1="63" y1="55" x2="63" y2="64" stroke="currentColor" strokeWidth="2.6" />
        <line x1="73" y1="55" x2="73" y2="61" stroke="currentColor" strokeWidth="2.6" />
        <line x1="83" y1="55" x2="83" y2="63" stroke="currentColor" strokeWidth="2.6" />
      </g>
      {/* Crossed Scissors */}
      <g stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        <line x1="73" y1="40" x2="46" y2="88" />
        <line x1="47" y1="44" x2="76" y2="88" />
        <circle cx="42" cy="95" r="8" fill="white" />
        <circle cx="80" cy="95" r="8" fill="white" />
        <circle cx="60" cy="66" r="2.2" fill="currentColor" />
      </g>
    </svg>
  );
}

export default function MadeToOrderBanner({ mtoStatus, qty, compact = false }) {
  if (!mtoStatus?.isMto) return null;

  const weeks = mtoStatus.leadTimeWeeks || 4;
  const isExceedsStock = mtoStatus.reason === "EXCEEDS_STOCK";

  if (compact) {
    return (
      <div className="mt-1.5 flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-950">
        <MadeToOrderIcon className="w-8 h-8 text-black shrink-0" />
        <div className="text-[11px] leading-snug">
          <span className="font-bold uppercase tracking-wide">Made to Order ({weeks}-Week Delivery)</span>
          {isExceedsStock && (
            <p className="text-amber-800">
              Due to inventory levels ({mtoStatus.availableStock} available), qty {qty} has switched to MTO and requires {weeks} weeks for delivery.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mb-4 p-3.5 rounded-xl border-2 border-amber-400 bg-amber-50 flex items-center gap-3.5 shadow-xs">
      <div className="bg-white rounded-xl p-1.5 border border-amber-200 shrink-0">
        <MadeToOrderIcon className="w-14 h-14 text-black" />
      </div>
      <div className="text-xs sm:text-sm text-amber-950 space-y-0.5">
        <p className="font-bold uppercase tracking-wide text-amber-900">
          Made to Order (MTO) — {weeks}-Week Lead Time
        </p>
        {isExceedsStock ? (
          <p className="text-xs text-amber-900/90 leading-relaxed">
            Due to current inventory levels (<strong>{mtoStatus.availableStock}</strong> in stock), ordering{" "}
            <strong>{qty} pieces</strong> automatically switches this entire order to{" "}
            <strong>Made to Order</strong> and requires approximately <strong>{weeks} weeks</strong> for delivery.
          </p>
        ) : (
          <p className="text-xs text-amber-900/90 leading-relaxed">
            This item is currently <strong>Made to Order</strong> with a minimum order of{" "}
            <strong>{mtoStatus.mtoMoqQuantity || 6} pieces</strong> (quantities 1–{(mtoStatus.mtoMoqQuantity || 6) - 1} are disabled) and requires approximately{" "}
            <strong>{weeks} weeks</strong> for delivery.
          </p>
        )}
      </div>
    </div>
  );
}
