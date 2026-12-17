import React from "react";

/**
 * Crisp vector "MADE TO ORDER" emblem (curved header + crossed ruler & scissors)
 * matching the official Club Pro Made-to-Order icon.
 */
export function MadeToOrderIcon({ className = "w-10 h-10" }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Made to Order"
    >
      <defs>
        <path id="mto-arc-gg" d="M 20,62 A 40,40 0 0,1 100,62" />
      </defs>
      <text
        fill="currentColor"
        fontSize="14.5"
        fontWeight="800"
        letterSpacing="1.2"
        fontFamily="'Barlow Condensed', 'Impact', 'Arial Narrow', sans-serif"
      >
        <textPath href="#mto-arc-gg" startOffset="50%" textAnchor="middle">
          MADE TO ORDER
        </textPath>
      </text>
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

export default function MadeToOrderBanner({ mtoStatus, qty }) {
  if (!mtoStatus?.isMto) return null;

  const weeks = mtoStatus.leadTimeWeeks || 4;
  const isExceedsStock = mtoStatus.reason === "EXCEEDS_STOCK";

  return (
    <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-950">
      <div className="bg-white rounded-lg p-0.5 border border-amber-200 shrink-0">
        <MadeToOrderIcon className="w-9 h-9 text-black" />
      </div>
      <div className="text-[11px] leading-snug">
        <p className="font-bold uppercase tracking-wide text-amber-900">
          Made to Order (MTO) — {weeks}-Week Delivery
        </p>
        {isExceedsStock ? (
          <p className="text-amber-800">
            Due to inventory levels ({mtoStatus.availableStock} available), this order of{" "}
            <strong>{qty} pcs</strong> has changed to MTO and requires{" "}
            <strong>{weeks} weeks</strong> for delivery.
          </p>
        ) : (
          <p className="text-amber-800">
            Minimum {mtoStatus.mtoMoqQuantity || 6} pcs (qty 1–{(mtoStatus.mtoMoqQuantity || 6) - 1} disabled). Estimated delivery: {weeks} weeks.
          </p>
        )}
      </div>
    </div>
  );
}
