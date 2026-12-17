import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Package,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { BRAND_GROUPS } from './BrandSelector';
import { getModelConfig } from '../data';
import {
  BILLING_QUANTITY_PER_ITEM,
  ENCLOSURE_IMAGE_MAP,
  DEFAULT_ENCLOSURE_IMG,
} from '../data/customizerConfig';

export interface CheckoutOrderItem {
  id: string;
  apiProductId?: number;
  sku?: string;
  stock?: number;
  moqEnabled?: boolean;
  moqQuantity?: number;
  name: string;
  subtitle?: string;
  quantity: number;
  price: number;
  image?: string;
  colorHex?: string;
}

export interface CheckoutBuildData {
  brandId: string;
  brandName: string;
  modelTitle: string;
  cartImage: string;
  totalPrice: number;
  returnPath: string;
  items: CheckoutOrderItem[];
}

const US_STATES = [
  'Alabama',
  'Alaska',
  'Arizona',
  'Arkansas',
  'California',
  'Colorado',
  'Connecticut',
  'Delaware',
  'District of Columbia',
  'Florida',
  'Georgia',
  'Hawaii',
  'Idaho',
  'Illinois',
  'Indiana',
  'Iowa',
  'Kansas',
  'Kentucky',
  'Louisiana',
  'Maine',
  'Maryland',
  'Massachusetts',
  'Michigan',
  'Minnesota',
  'Mississippi',
  'Missouri',
  'Montana',
  'Nebraska',
  'Nevada',
  'New Hampshire',
  'New Jersey',
  'New Mexico',
  'New York',
  'North Carolina',
  'North Dakota',
  'Ohio',
  'Oklahoma',
  'Oregon',
  'Pennsylvania',
  'Rhode Island',
  'South Carolina',
  'South Dakota',
  'Tennessee',
  'Texas',
  'Utah',
  'Vermont',
  'Virginia',
  'Washington',
  'West Virginia',
  'Wisconsin',
  'Wyoming',
];

const formatUsd = (amount: number): string =>
  `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function getFallbackBuild(): CheckoutBuildData {
  const defaultGroup = BRAND_GROUPS[0];
  const defaultModel = defaultGroup.models[0];
  const cfg = getModelConfig(defaultModel.id);
  const firstEnc = cfg.enclosures[0];
  const encImg = firstEnc
    ? ENCLOSURE_IMAGE_MAP[firstEnc.imageKey || ''] ||
      ENCLOSURE_IMAGE_MAP[firstEnc.id] ||
      DEFAULT_ENCLOSURE_IMG
    : defaultModel.cartImage;

  return {
    brandId: defaultModel.id,
    brandName: defaultModel.name,
    modelTitle: defaultModel.modelTitle,
    cartImage: defaultModel.cartImage,
    totalPrice: firstEnc ? firstEnc.price * BILLING_QUANTITY_PER_ITEM : 0,
    returnPath: `/product/${defaultModel.id}`,
    items: firstEnc
      ? [
          {
            id: `enclosure-${firstEnc.id}`,
            name: `${firstEnc.name} (Black)`,
            subtitle: defaultModel.modelTitle,
            quantity: BILLING_QUANTITY_PER_ITEM,
            price: firstEnc.price,
            image: encImg,
          },
        ]
      : [
          {
            id: `cart-${defaultModel.id}`,
            name: defaultModel.modelTitle,
            quantity: 1,
            price: 0,
            image: defaultModel.cartImage,
          },
        ],
  };
}

interface CheckoutPageProps {
  onCheckoutComplete?: () => void;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({ onCheckoutComplete }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const build = useMemo<CheckoutBuildData>(() => {
    const stateBuild = (location.state as { build?: CheckoutBuildData } | null)?.build;
    if (stateBuild && Array.isArray(stateBuild.items)) return stateBuild;

    try {
      const saved =
        sessionStorage.getItem('checkout_build') || localStorage.getItem('checkout_build');
      if (saved) {
        const parsed = JSON.parse(saved) as CheckoutBuildData;
        if (parsed && Array.isArray(parsed.items)) return parsed;
      }
    } catch {
      // ignore storage errors
    }

    return getFallbackBuild();
  }, [location.state]);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [apartment, setApartment] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [zipCode, setZipCode] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [orderRef, setOrderRef] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Checkout | Club Pro';
  }, []);

  const totalAmount = useMemo(() => {
    const computed = build.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    if (computed > 0) return computed;
    if (typeof build.totalPrice === 'number' && !Number.isNaN(build.totalPrice)) {
      return build.totalPrice;
    }
    return 0;
  }, [build]);

  const totalUnits = useMemo(() => {
    return build.items.reduce((sum, item) => (item.price > 0 ? sum + item.quantity : sum), 0);
  }, [build]);

  const handleBackToCustomizer = () => {
    navigate(build.returnPath || `/product/${build.brandId}`);
  };

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();

    if (
      !fullName.trim() ||
      !email.trim() ||
      !streetAddress.trim() ||
      !city.trim() ||
      !stateName.trim() ||
      !zipCode.trim()
    ) {
      setFormError('Please fill in all required Billing & Shipping fields.');
      return;
    }

    setFormError(null);
    const ref = `CC-${Math.floor(100000 + Math.random() * 900000)}`;
    setOrderRef(ref);

    try {
      sessionStorage.removeItem('checkout_build');
      localStorage.removeItem('checkout_build');
      localStorage.removeItem('cart_build');
      localStorage.removeItem('customizer_cart');
    } catch {
      // ignore storage errors
    }

    onCheckoutComplete?.();
  };

  const inputClass =
    'w-full h-10 rounded-[8px] border border-[#d8dde4] bg-white px-3.5 text-sm text-[#111418] placeholder-[#9ca3af] focus:outline-none focus:border-[#FFD000] focus:ring-2 focus:ring-[#FFD000]/25 transition-colors';

  const labelClass = 'block text-xs font-semibold text-[#111418] mb-1.5';

  if (orderRef) {
    return (
      <main className="flex-1 min-h-0 w-full overflow-y-auto bg-[#fafafa] px-4 sm:px-8 py-10 flex items-center justify-center font-['Poppins',sans-serif]">
        <div className="w-full max-w-[520px] rounded-[16px] border border-[#e5e7eb] bg-white p-7 sm:p-9 shadow-[0_12px_36px_rgba(0,0,0,0.06)] text-center">
          <div className="w-14 h-14 rounded-full bg-[#FFF9DB] text-[#111418] border border-[#FFD000]/60 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8 stroke-[2.2]" />
          </div>
          <span className="inline-block px-3 py-1 rounded-full bg-[#FFF9DB] text-[#111418] border border-[#FFD000]/60 text-[11px] font-semibold uppercase tracking-wider mb-3">
            Order {orderRef}
          </span>
          <h1 className="text-2xl sm:text-[28px] font-bold text-[#111418] tracking-tight">
            Order Placed Successfully
          </h1>
          <p className="text-sm text-[#6b7280] mt-2 leading-relaxed">
            Thank you, <span className="font-semibold text-[#111418]">{fullName}</span>. Our team
            will review your <span className="font-semibold text-[#111418]">{build.modelTitle}</span>{' '}
            order and reach out to <span className="font-semibold text-[#111418]">{email}</span> to
            confirm shipping and payment.
          </p>

          <div className="mt-6 rounded-[10px] bg-[#FFD000] px-4 py-3 flex items-center justify-between">
            <div className="text-left">
              <span className="text-sm font-semibold text-[#111418] block leading-tight">
                Order Total
              </span>
              {totalUnits > 0 && (
                <span className="text-[11px] font-medium text-[#111418]/75">
                  {totalUnits} units total
                </span>
              )}
            </div>
            <span className="text-lg font-bold text-[#111418] tabular-nums">
              {formatUsd(totalAmount)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate('/brands')}
            className="mt-6 w-full h-12 rounded-[12px] bg-[#141414] hover:bg-[#262626] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <span>Start a New Build</span>
            <ArrowRight className="w-4 h-4 stroke-[2.4]" />
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 min-h-0 w-full overflow-y-auto bg-white font-['Poppins',sans-serif]">
      <div className="w-full max-w-[1140px] mx-auto px-4 sm:px-8 py-6 sm:py-9">
        {/* Page Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <h1 className="text-[28px] sm:text-[34px] font-bold text-[#111418] tracking-tight leading-tight">
              Checkout
            </h1>
            <p className="text-xs sm:text-sm text-[#6b7280] mt-1">
              Complete your order in a few simple steps.
            </p>
          </div>

          <button
            type="button"
            onClick={handleBackToCustomizer}
            id="btn-checkout-back"
            className="group inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#d6d8dc] bg-[#f3f3f3] hover:bg-[#FFF9DB] hover:border-[#FFD000] text-[#111418] text-xs font-medium transition-all duration-150 cursor-pointer"
          >
            <ArrowLeft
              className="w-3.5 h-3.5 text-[#111418] group-hover:text-[#111418] transition-transform duration-150 group-hover:-translate-x-0.5"
              strokeWidth={2.2}
            />
            <span>Back to Customizer</span>
          </button>
        </div>

        {/* Two-Column Checkout Form */}
        <form
          onSubmit={handlePlaceOrder}
          noValidate
          className="grid grid-cols-1 lg:grid-cols-[1.16fr_0.84fr] gap-6 lg:gap-8 items-start"
        >
          {/* Left Card: Billing & Shipping */}
          <section className="rounded-[16px] border border-[#e5e7eb] bg-white p-5 sm:p-7 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
            <div className="flex items-center gap-3 mb-5">
              <span className="w-9 h-9 rounded-[10px] bg-[#FFF9DB] border border-[#FFD200]/60 text-[#111418] flex items-center justify-center shrink-0">
                <Truck className="w-[18px] h-[18px]" strokeWidth={2.1} />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-[#111418] tracking-tight">
                Billing &amp; Shipping
              </h2>
            </div>

            <div className="space-y-4">
              {/* Row 1: Full Name + Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="checkout-full-name" className={labelClass}>
                    Full Name <span className="text-[#111418]">*</span>
                  </label>
                  <input
                    id="checkout-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="checkout-email" className={labelClass}>
                    Email <span className="text-[#111418]">*</span>
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email address"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Row 2: Phone */}
              <div>
                <label htmlFor="checkout-phone" className={labelClass}>
                  Phone
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Enter your phone number"
                  className={inputClass}
                />
              </div>

              {/* Row 3: Street Address */}
              <div>
                <label htmlFor="checkout-street" className={labelClass}>
                  Street Address <span className="text-[#111418]">*</span> (no P.O. Boxes)
                </label>
                <input
                  id="checkout-street"
                  type="text"
                  required
                  value={streetAddress}
                  onChange={(e) => setStreetAddress(e.target.value)}
                  placeholder="Enter your street address"
                  className={inputClass}
                />
              </div>

              {/* Row 4: Apartment, suite, etc. */}
              <div>
                <label htmlFor="checkout-apt" className={labelClass}>
                  Apartment, suite, etc.
                </label>
                <input
                  id="checkout-apt"
                  type="text"
                  value={apartment}
                  onChange={(e) => setApartment(e.target.value)}
                  placeholder="Enter apartment, suite, etc."
                  className={inputClass}
                />
              </div>

              {/* Row 5: City + State */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="checkout-city" className={labelClass}>
                    City <span className="text-[#111418]">*</span>
                  </label>
                  <input
                    id="checkout-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Enter city"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="checkout-state" className={labelClass}>
                    State <span className="text-[#111418]">*</span>
                  </label>
                  <select
                    id="checkout-state"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className={`${inputClass} cursor-pointer ${
                      !stateName ? 'text-[#6b7280]' : 'text-[#111418]'
                    }`}
                  >
                    <option value="">Select state</option>
                    {US_STATES.map((st) => (
                      <option key={st} value={st} className="text-[#111418]">
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 6: ZIP (left half column) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="checkout-zip" className={labelClass}>
                    ZIP <span className="text-[#111418]">*</span>
                  </label>
                  <input
                    id="checkout-zip"
                    type="text"
                    required
                    value={zipCode}
                    onChange={(e) => setZipCode(e.target.value)}
                    placeholder="Enter ZIP code"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Row 7: Order Notes */}
              <div>
                <label htmlFor="checkout-notes" className={labelClass}>
                  Order Notes
                </label>
                <textarea
                  id="checkout-notes"
                  rows={3}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Add any special instructions for your order.."
                  className="w-full rounded-[8px] border border-[#d8dde4] bg-white px-3.5 py-2.5 text-sm text-[#111418] placeholder-[#9ca3af] focus:outline-none focus:border-[#FFD000] focus:ring-2 focus:ring-[#FFD000]/25 transition-colors resize-y"
                />
              </div>

              {formError && (
                <p className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-[8px] px-3 py-2">
                  {formError}
                </p>
              )}
            </div>
          </section>

          {/* Right Card: Your Order */}
          <aside className="rounded-[16px] border border-[#e5e7eb] bg-white p-5 sm:p-7 shadow-[0_2px_12px_rgba(0,0,0,0.03)] lg:sticky lg:top-6">
            <div className="flex items-center justify-between gap-2 mb-5">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-[10px] bg-[#FFF9DB] border border-[#FFD200]/60 text-[#111418] flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={2.1} />
                </span>
                <h2 className="text-base sm:text-lg font-bold text-[#111418] tracking-tight">
                  Your Order
                </h2>
              </div>

              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF9DB] border border-[#FFD200]/70 text-[11px] font-semibold text-[#111418] shrink-0">
                <Package className="w-3.5 h-3.5 text-[#C9A000]" strokeWidth={2.2} />
                <span>Qty {BILLING_QUANTITY_PER_ITEM} / item</span>
              </span>
            </div>

            {/* Order Items */}
            <div className="space-y-4 max-h-[290px] overflow-y-auto thin-scrollbar pr-0.5 pt-1.5">
              {build.items.map((item) => (
                <div key={item.id} className="flex items-center gap-3.5">
                  <div className="relative w-14 h-14 rounded-[10px] border border-[#e5e7eb] bg-[#f9fafb] shrink-0 flex items-center justify-center p-1.5">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-contain rounded-[6px]"
                      />
                    ) : item.colorHex ? (
                      <div
                        className="w-full h-full rounded-[6px] border border-black/10"
                        style={{ backgroundColor: item.colorHex }}
                      />
                    ) : (
                      <ShoppingBag className="w-5 h-5 text-[#EAB800]" strokeWidth={2} />
                    )}
                    {item.price > 0 && item.quantity > 1 && (
                      <span
                        title={`Quantity: ${item.quantity}`}
                        className="absolute -top-2 -right-2 min-w-[22px] h-[22px] px-1 rounded-full bg-[#111418] text-[#FFD200] text-[10.5px] font-bold flex items-center justify-center leading-none shadow-xs tabular-nums"
                      >
                        {item.quantity}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#111418] leading-snug">
                      {item.name}
                    </p>
                    {item.subtitle && (
                      <p className="text-[11.5px] text-[#6b7280] mt-0.5 truncate">
                        {item.subtitle}
                      </p>
                    )}
                    {item.price > 0 && (
                      <p className="text-[11.5px] font-medium text-[#5B6270] mt-0.5 tabular-nums">
                        Qty {item.quantity} × {formatUsd(item.price)} / ea
                      </p>
                    )}
                  </div>

                  <span className="text-sm font-bold text-[#111418] shrink-0 tabular-nums">
                    {item.price > 0 ? formatUsd(item.price * item.quantity) : 'Included'}
                  </span>
                </div>
              ))}
            </div>

            {/* Divider */}
            <div className="h-px bg-[#eceef1] my-5" />

            {/* Billing Breakdown Rows */}
            <div className="space-y-2.5 text-sm mb-4">
              {totalUnits > 0 && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[#4b525d]">
                      Subtotal ({totalUnits} units)
                    </span>
                    <span className="text-[#111418] font-semibold tabular-nums">
                      {formatUsd(totalAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#4b525d]">Billing Quantity</span>
                    <span className="text-[#111418] font-medium">
                      {BILLING_QUANTITY_PER_ITEM} units per item
                    </span>
                  </div>
                </>
              )}
              <div className="flex items-center justify-between">
                <span className="text-[#4b525d]">Shipping</span>
                <span className="text-[#111418] font-medium">Confirmed after order</span>
              </div>
            </div>

            {/* Total Highlight Box */}
            <div className="rounded-[10px] bg-[#FFD000] px-4 py-3.5 flex items-center justify-between mb-4">
              <div>
                <span className="text-base sm:text-lg font-bold text-[#111418] block leading-tight">
                  Total
                </span>
                {totalUnits > 0 && (
                  <span className="text-[11px] font-medium text-[#111418]/75">
                    {totalUnits} units total
                  </span>
                )}
              </div>
              <span
                id="checkout-total-amount"
                className="text-lg sm:text-xl font-bold text-[#111418] tabular-nums"
              >
                {formatUsd(totalAmount)}
              </span>
            </div>

            {/* Security & Review Note */}
            <div className="flex items-start gap-2.5 mb-5 px-0.5">
              <ShieldCheck
                className="w-5 h-5 text-[#EAB800] shrink-0 mt-0.5"
                strokeWidth={2}
              />
              <p className="text-xs text-[#6b7280] leading-relaxed">
                Payment is arranged securely with our team after your order is reviewed. Prices
                are re-verified by the server.
              </p>
            </div>

            {/* Primary CTA Button */}
            <button
              type="submit"
              id="btn-place-order"
              className="w-full h-[50px] rounded-[12px] bg-[#141414] hover:bg-[#262626] active:scale-[0.99] text-white text-sm sm:text-base font-semibold flex items-center justify-center gap-2.5 transition-all cursor-pointer group shadow-xs"
            >
              <span>Place Order</span>
              <ArrowRight
                className="w-4 h-4 stroke-[2.5] transition-transform duration-200 group-hover:translate-x-1"
              />
            </button>
          </aside>
        </form>
      </div>
    </main>
  );
};

export default CheckoutPage;
