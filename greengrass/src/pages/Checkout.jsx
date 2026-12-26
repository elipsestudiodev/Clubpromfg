import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import {
  getMoqConfig,
  getMtoConfig,
  isStrictMtoProduct,
  evaluateMtoStatus,
  getSingleUnitPrice,
  getWholesaleUnitPrice,
  getNextAllowedQty,
  getPrevAllowedQty,
  isMoqDiscountActive,
  isSingleUnitSurchargeActive,
  getMoqBadgeText,
} from "../utils/moq";
import MadeToOrderBanner from "../components/MadeToOrderBadge";
import cardImg from "/assets/cpm_club_car.webp";
import {
  ArrowRight, Trash2, ShoppingCart, Check, CreditCard, Lock, Loader2,
  ShieldCheck, CheckCircle2, AlertCircle, ChevronLeft, ChevronRight, ChevronDown, Truck, Zap,
  Image as ImageIcon, Upload, FileText, Plus, X
} from "lucide-react";
import { API_HOST, BASE_URL } from "../utils/api";

const PREVIEWABLE_LOGO_TYPES = new Set(["PNG", "JPG", "JPEG", "WEBP", "SVG"]);
const ACCEPTED_LOGO_EXTS = ".png,.jpg,.jpeg,.webp,.svg,.pdf,.ai,.eps,.dst";

export default function Checkout() {
  const navigate = useNavigate();
  const { carts, updateQty, updateItemLogos, removeItem, clearCart, buildSnapshots } = useCart();
  const items = carts || []; // flat array of products
  const [activeSnapshotIdx, setActiveSnapshotIdx] = useState(0);

  useEffect(() => {
    setActiveSnapshotIdx(0);
  }, [buildSnapshots]);

  /* ── User Logo Library state (Green Grass) ─────────────── */
  const [userLogos, setUserLogos] = useState([]);
  const [logosLoading, setLogosLoading] = useState(false);
  const [quickUploadItemId, setQuickUploadItemId] = useState(null);
  const [quickLogoName, setQuickLogoName] = useState("");
  const [quickLogoFile, setQuickLogoFile] = useState(null);
  const [quickUploading, setQuickUploading] = useState(false);
  const [quickUploadError, setQuickUploadError] = useState("");

  const hasLogoEligibleItems = items.some((i) => Boolean(i.logoEligible));

  const fetchUserLogos = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    setLogosLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/logos/my`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUserLogos((data.logos || []).filter((l) => l.status !== "REJECTED"));
      }
    } catch (err) {
      console.warn("Could not load user logo library:", err);
    } finally {
      setLogosLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hasLogoEligibleItems) {
      fetchUserLogos();
    }
  }, [hasLogoEligibleItems, fetchUserLogos]);

  const toggleItemLogo = (item, logo) => {
    const maxAllowed = Math.max(1, Number(item.maxLogos || 1));
    const current = Array.isArray(item.selectedLogos) ? item.selectedLogos : [];
    const exists = current.some((l) => l.id === logo.id);
    if (exists) {
      updateItemLogos(item.id, current.filter((l) => l.id !== logo.id));
      return;
    }
    if (maxAllowed === 1) {
      updateItemLogos(item.id, [{ id: logo.id, name: logo.name, fileUrl: logo.fileUrl, fileType: logo.fileType, placement: "" }]);
      return;
    }
    if (current.length >= maxAllowed) return;
    updateItemLogos(item.id, [
      ...current,
      { id: logo.id, name: logo.name, fileUrl: logo.fileUrl, fileType: logo.fileType, placement: "" },
    ]);
  };

  const updateLogoPlacement = (item, logoId, placement) => {
    const current = Array.isArray(item.selectedLogos) ? item.selectedLogos : [];
    updateItemLogos(
      item.id,
      current.map((l) => (l.id === logoId ? { ...l, placement } : l))
    );
  };

  const handleQuickLogoUpload = async (item) => {
    setQuickUploadError("");
    if (!quickLogoFile) {
      setQuickUploadError("Please select a logo file.");
      return;
    }
    const token = localStorage.getItem("token");
    if (!token) {
      setQuickUploadError("Please log in to upload logos.");
      return;
    }
    setQuickUploading(true);
    try {
      const fd = new FormData();
      fd.append("name", quickLogoName.trim() || quickLogoFile.name.replace(/\.[^.]+$/, ""));
      fd.append("logo", quickLogoFile);
      const res = await fetch(`${BASE_URL}/logos/my`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      const created = data.logo;
      setUserLogos((prev) => [created, ...prev]);
      toggleItemLogo(item, created);
      setQuickUploadItemId(null);
      setQuickLogoName("");
      setQuickLogoFile(null);
    } catch (err) {
      setQuickUploadError(err.message);
    } finally {
      setQuickUploading(false);
    }
  };

  /* ── Gateway state ──────────────────────────────────────── */
  const [gateway, setGateway]           = useState('dime');
  const [dimeTokenKey, setDimeTokenKey] = useState('');
  const [dimeGatewayUrl, setDimeGatewayUrl] = useState('https://dime.transactiongateway.com');
  const [gatewayLoading, setGatewayLoading] = useState(true);

  /* ── Dime UI state ──────────────────────────────────────── */
  const [collectJsReady, setCollectJsReady] = useState(false);
  const [processing, setProcessing]         = useState(false);
  const [dimeError, setDimeError]           = useState('');
  const [paySuccess, setPaySuccess]         = useState(false);
  const [bypassPayment, setBypassPayment]   = useState(false);

  /* ── Shipping & Billing Address State ───────────────────── */
  const [shippingAddress, setShippingAddress] = useState({
    fullName: '',
    address1: '',
    address2: '',
    city: '',
    state: '',
    zip: '',
    country: 'US',
    phone: '',
  });

  /* ── Live Shipping Rate state ────────────────────────────── */
  const [shippingCost, setShippingCost] = useState(0);
  const [shippingServiceName, setShippingServiceName] = useState('');
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingRates, setShippingRates] = useState([]);
  const [availableCountries, setAvailableCountries] = useState([]);
  const [countriesLoading, setCountriesLoading] = useState(true);

  // Refs to avoid stale closures in callbacks
  const shippingCostRef = useRef(0);
  const shippingServiceNameRef = useRef('');

  useEffect(() => {
    shippingCostRef.current = shippingCost;
  }, [shippingCost]);

  useEffect(() => {
    shippingServiceNameRef.current = shippingServiceName;
  }, [shippingServiceName]);

  useEffect(() => {
    fetch(`${BASE_URL}/shipping/countries`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.countries)) {
          setAvailableCountries(data.countries);
          if (data.countries.length > 0) {
            setShippingAddress((prev) => ({
              ...prev,
              country: prev.country && data.countries.some((c) => c.code === prev.country)
                ? prev.country
                : data.countries[0].code,
            }));
          }
        }
      })
      .catch((err) => console.warn('Could not load dynamic shipping countries:', err))
      .finally(() => setCountriesLoading(false));
  }, []);

  const subtotal = items.reduce(
    (total, item) => total + item.price * item.qty,
    0
  );

  const finalTotal = subtotal + (shippingCost || 0);

  /* ── Live Shipping Rate Auto-Fetch on Address/Zip change ─── */
  useEffect(() => {
    if (!shippingAddress.zip || shippingAddress.zip.trim().length < 3 || items.length === 0) {
      return;
    }

    const timer = setTimeout(async () => {
      setShippingLoading(true);
      try {
        const res = await fetch(`${BASE_URL}/shipping/calculate-rate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: items.map((item) => ({
              id: item.id,
              qty: Number(item.qty || item.quantity || 1),
              price: Number(item.price),
            })),
            shippingAddress: {
              zip: shippingAddress.zip.trim(),
              state: shippingAddress.state?.trim(),
              city: shippingAddress.city?.trim(),
              address1: shippingAddress.address1?.trim(),
              country: (shippingAddress.country || 'US').trim(),
            },
          }),
        });

        const data = await res.json();
        if (data.success) {
          const ratesList = Array.isArray(data.rates) ? data.rates : [];
          setShippingRates(ratesList);
          setShippingServiceName((prevService) => {
            const matched = ratesList.find((r) => r.serviceName === prevService);
            if (matched) {
              setShippingCost(Number(matched.cost || 0));
              return prevService;
            }
            setShippingCost(Number(data.shippingCost || 0));
            return data.serviceName || 'FedEx Ground®';
          });
        }
      } catch (err) {
        console.warn('Failed to calculate live shipping rate:', err);
      } finally {
        setShippingLoading(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [shippingAddress.zip, shippingAddress.state, shippingAddress.country, items]);

  // Keep stable refs so submitDimeCharge doesn't reload Collect.js on logo/placement edits
  const shippingAddressRef = useRef(shippingAddress);
  useEffect(() => {
    shippingAddressRef.current = shippingAddress;
  }, [shippingAddress]);

  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // Prefill shipping address from logged in user profile / localStorage
  useEffect(() => {
    const loadProfile = async () => {
      let userData = null;
      try {
        const token = localStorage.getItem('token');
        if (token) {
          const res = await fetch(`${BASE_URL}/profile`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (res.ok) {
            userData = await res.json();
          }
        }
      } catch (e) {
        console.error('Failed to fetch profile:', e);
      }

      if (!userData) {
        try {
          const userRaw = localStorage.getItem('user');
          if (userRaw) userData = JSON.parse(userRaw);
        } catch (e) {
          console.error('Failed to parse user from localStorage:', e);
        }
      }

      if (userData) {
        const rawCountry = userData.billingCountry || userData.commercialCountry || '';
        let cleanCountry = 'US';
        if (rawCountry) {
          const c = String(rawCountry).trim().toUpperCase();
          if (c === 'US' || c === 'USA' || c.includes('UNITED STATES')) {
            cleanCountry = 'US';
          } else if (c === 'CA' || c === 'CAN' || c.includes('CANADA')) {
            cleanCountry = 'CA';
          } else if (c === 'MX' || c === 'MEX' || c.includes('MEXICO')) {
            cleanCountry = 'MX';
          } else if (c === 'GB' || c === 'UK' || c.includes('UNITED KINGDOM') || c.includes('GREAT BRITAIN')) {
            cleanCountry = 'GB';
          } else {
            cleanCountry = c.length === 2 ? c : 'US';
          }
        }
        setShippingAddress((prev) => ({
          ...prev,
          fullName: userData.fullName || userData.name || prev.fullName || '',
          address1: userData.billingStreet || userData.commercialStreet || prev.address1 || '',
          city:     userData.billingCity || userData.commercialCity || prev.city || '',
          state:    userData.billingState || userData.commercialState || prev.state || '',
          zip:      userData.billingZip || userData.commercialZip || prev.zip || '',
          country:  cleanCountry,
          phone:    userData.phone || prev.phone || '',
        }));
      }
    };

    loadProfile();
  }, []);



  /* ── 1. Fetch gateway config ─────────────────────────────── */
  useEffect(() => {
    (async () => {
      try {
        const res  = await fetch(`${BASE_URL}/payment/gateway-config`);
        const data = await res.json();
        setGateway('dime');
        setBypassPayment(Boolean(data.bypassPayment));
        setDimeTokenKey(data.tokenizationKey || '');
        setDimeGatewayUrl(data.gatewayUrl || 'https://dime.transactiongateway.com');
      } catch (err) {
        console.warn('Gateway config fetch fallback:', err);
        setGateway('dime');
      } finally {
        setGatewayLoading(false);
      }
    })();
  }, []);

  /* ── 2. Submit charge to backend (called directly from CollectJS callback) ── */
  const submitDimeCharge = useCallback(async (paymentToken) => {
    const token = localStorage.getItem('token');
    if (!token) {
      alert('Please log in to proceed with checkout.');
      navigate('/login');
      return;
    }

    const currentItems = itemsRef.current || [];
    const currentShipping = shippingAddressRef.current;
    const currentShippingCost = Number(shippingCostRef.current || 0);
    const currentShippingService = shippingServiceNameRef.current || 'Standard Shipping';
    const currentSubtotal = currentItems.reduce(
      (total, item) => total + Number(item.price) * Number(item.qty || item.quantity || 1),
      0
    );
    const calculatedTotal = (currentSubtotal + currentShippingCost).toFixed(2);

    try {
      const chosenCarrier = (currentShippingService || '').toLowerCase().includes('fedex') ? 'FedEx' : 'UPS';
      const payload = {
        payment_token: paymentToken,
        amount: calculatedTotal,
        carrier: chosenCarrier,
        serviceLevel: currentShippingService,
        website: 'greengrass',
        items: currentItems.map((item) => ({
          id:    item.id,
          name:  item.name,
          price: Number(item.price),
          qty:   Number(item.qty || item.quantity || 1),
          ...(item.logoEligible && Array.isArray(item.selectedLogos) && item.selectedLogos.length > 0
            ? {
                selectedLogos: item.selectedLogos.map((l) => ({
                  id: l.id,
                  placement: l.placement || null,
                })),
              }
            : {}),
        })),
        shippingAddress: {
          fullName: currentShipping.fullName,
          address1: currentShipping.address1,
          address2: currentShipping.address2,
          city:     currentShipping.city,
          state:    currentShipping.state,
          zip:      currentShipping.zip,
          country:  currentShipping.country || 'US',
          phone:    currentShipping.phone,
          carrier:  chosenCarrier,
          shippingCost: currentShippingCost.toFixed(2),
          shippingServiceName: currentShippingService,
        },
        billingAddress: {
          firstName: currentShipping.fullName?.trim().split(/\s+/)[0] || '',
          lastName:  currentShipping.fullName?.trim().split(/\s+/).slice(1).join(' ') || '',
          address1:  currentShipping.address1,
          address2:  currentShipping.address2,
          city:      currentShipping.city,
          state:     currentShipping.state,
          zip:       currentShipping.zip,
          country:   currentShipping.country || 'US',
        },
      };

      const res = await fetch(`${BASE_URL}/payment/dime-charge`, {
        method:  'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization:  `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        alert('Session expired. Please log in again.');
        navigate('/login');
        return;
      }

      const data = await res.json();

      if (!res.ok || !data.success) {
        setDimeError(data.message || 'Payment failed. Please check your card details and try again.');
        setProcessing(false);
        return;
      }

      // ✅ Success
      clearCart();
      setPaySuccess(true);
      setTimeout(() => {
        navigate('/');
      }, 4000);

    } catch (err) {
      console.error('Dime charge error:', err);
      setDimeError('A network error occurred. Please try again.');
      setProcessing(false);
    }
  }, [clearCart, navigate]);

  /* ── 3. Load Collect.js when gateway === "dime" ──────────── */
  useEffect(() => {
    if (gateway !== 'dime' || !dimeTokenKey) return;

    document.getElementById('collectjs-script')?.remove();

    const script = document.createElement('script');
    script.id = 'collectjs-script';
    script.src = `${dimeGatewayUrl}/token/Collect.js`;
    script.setAttribute('data-tokenization-key', dimeTokenKey);
    script.async = true;

    script.onload = () => {
      if (!window.CollectJS) return;

      window.CollectJS.configure({
        variant: 'inline',
        validationCallback: (field, status, message) => {
          if (!status) {
            setProcessing(false);
            const fieldNames = { ccnumber: 'Card Number', ccexp: 'Expiry Date', cvv: 'CVV' };
            setDimeError(`Please enter a valid ${fieldNames[field] || field}.`);
          }
        },
        callback: (response) => {
          if (response && response.token) {
            submitDimeCharge(response.token);
          } else {
            console.error('CollectJS tokenization response error:', response);
            setDimeError(response?.error || response?.message || 'Invalid card details. Please check your card number, expiry, and CVV.');
            setProcessing(false);
          }
        },
        fields: {
          ccnumber: { selector: '#collect-ccnumber', placeholder: 'Card Number' },
          ccexp:    { selector: '#collect-ccexp',    placeholder: 'MM / YY' },
          cvv:      { selector: '#collect-cvv',      placeholder: 'CVC' },
        },
        customCss: {
          'color':            '#111827',
          'background-color': '#ffffff',
          'border':           '1px solid #d1d5db',
          'border-radius':    '6px',
          'font-family':      "'Inter', system-ui, -apple-system, sans-serif",
          'font-size':        '14px',
          'padding':          '0 12px',
          'width':            '100%',
          'height':           '40px',
          'line-height':      '40px',
          'box-sizing':       'border-box',
        },
        focusCss: {
          'border':           '1px solid #111827',
          'outline':          'none',
        },
        invalidCss: {
          'color':            '#ef4444',
          'border':           '1px solid #ef4444',
        },
        placeholderCss: {
          'color':            '#9ca3af',
          'font-size':        '14px',
        },
      });

      setCollectJsReady(true);
    };

    script.onerror = () => {
      setDimeError('Failed to load payment form. Please refresh the page.');
    };

    document.body.appendChild(script);

    return () => {
      document.getElementById('collectjs-script')?.remove();
    };
  }, [gateway, dimeTokenKey, dimeGatewayUrl, submitDimeCharge]);

  /* ── Dime submit handler ──────────────────────────────────── */
  const handleDimeSubmit = (e) => {
    e.preventDefault();
    setDimeError('');

    const token = localStorage.getItem('token');
    if (!token) {
      alert('Please log in to proceed with checkout.');
      navigate('/login');
      return;
    }
    if (items.length === 0) {
      setDimeError('Your cart is empty.');
      return;
    }
    if (!shippingAddress.fullName || !shippingAddress.address1 || !shippingAddress.city || !shippingAddress.zip) {
      setDimeError('Please fill in your Shipping Address (Full Name, Street Address, City, Zip Code).');
      return;
    }
    if (shippingLoading) {
      setDimeError('Calculating live shipping rates from UPS/carrier. Please wait a moment...');
      return;
    }
    if (bypassPayment) {
      setProcessing(true);
      submitDimeCharge('BYPASS_TEST_TOKEN');
      return;
    }

    if (!collectJsReady || !window.CollectJS) {
      setDimeError('Payment form is still loading. Please wait a moment.');
      return;
    }

    setProcessing(true);

    setTimeout(() => {
      setProcessing((currentlyProcessing) => {
        if (currentlyProcessing) {
          setDimeError('Please verify your card details (Card Number, Expiry, CVV) and try again.');
          return false;
        }
        return false;
      });
    }, 6000);

    try {
      window.CollectJS.startPaymentRequest();
    } catch (err) {
      console.error('CollectJS startPaymentRequest error:', err);
      setDimeError('Failed to process payment request. Please check card details.');
      setProcessing(false);
    }
  };

  /* ─────────────────────────────────────────────────────────── */
  /* SUCCESS SCREEN                                              */
  /* ─────────────────────────────────────────────────────────── */
  if (paySuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-10 max-w-md w-full text-center border border-gray-100">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 size={44} className="text-green-500" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Payment Successful!</h2>
          <p className="text-gray-500 mb-6">
            Your order has been placed successfully. You will receive a confirmation email shortly.
          </p>
          <div className="h-1 bg-gray-100 rounded-full overflow-hidden mb-4">
            <div className="h-full bg-green-500 animate-[width_4s_linear_forwards]" style={{ width: '100%', animation: 'shrink 4s linear forwards' }} />
          </div>
          <p className="text-sm text-gray-400">Redirecting to home page…</p>
        </div>
      </div>
    );
  }

  /* ─────────────────────────────────────────────────────────── */
  /* MAIN RENDER                                                 */
  /* ─────────────────────────────────────────────────────────── */
  return (
    <div className="min-h-screen bg-white text-gray-800 font-sans pt-8 pb-20">
      {/* Page Header */}
      <div className="container mx-auto px-6 mb-6 md:mb-8">
        <h1 className="flex items-center gap-2 text-3xl md:text-5xl font-serif font-bold">
          <span className="text-gray-600">Your</span>
          <span className="text-[#f9c821]">Build &amp; Checkout</span>
        </h1>
      </div>

      <div className="container mx-auto px-6 flex flex-col lg:flex-row gap-8 lg:gap-12 items-start">
        {/* LEFT: Live Captured 3D Build Preview (Left & Right Angles) or Fallback Image */}
        <div className="lg:w-[60%] space-y-4 lg:sticky lg:top-[190px] w-full">
          {(() => {
            const hasSnapshots =
              items.length > 0 && Array.isArray(buildSnapshots) && buildSnapshots.length > 0;
            const currentSnap = hasSnapshots
              ? buildSnapshots[Math.min(activeSnapshotIdx, buildSnapshots.length - 1)]
              : null;

            return (
              <>
                <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-gray-200 h-[350px] lg:h-[480px] group transition-all duration-300 bg-gray-900">
                  {currentSnap ? (
                    <img
                      src={currentSnap.dataUrl}
                      alt={currentSnap.label || "Your Custom 3D Build"}
                      className="w-full h-full object-cover transition-opacity duration-300"
                    />
                  ) : (
                    <div
                      className="absolute inset-0 w-full h-full bg-contain bg-center bg-no-repeat bg-white transition-transform duration-700 p-6"
                      style={{ backgroundImage: `url(${cardImg})` }}
                    />
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/15 pointer-events-none" />

                  {/* Top Badges */}
                  <div className="absolute top-0 left-0 right-0 p-5 flex justify-between items-start z-10">
                    <span className="bg-[#f9c821] text-black px-4 py-2 rounded-full text-xs font-extrabold tracking-widest uppercase shadow-md">
                      {hasSnapshots ? "YOUR CUSTOM 3D BUILD" : "PREMIUM SERIES"}
                    </span>
                    <span className="bg-white/95 backdrop-blur-md border border-gray-300 px-5 py-2 rounded-full shadow-lg text-xs font-bold tracking-widest flex items-center gap-2 text-gray-900">
                      NICE BUILD! <Check className="w-4 h-4 text-[#f9c821]" />
                    </span>
                  </div>

                  {/* Prev / Next Arrows for Multiple Angles */}
                  {hasSnapshots && buildSnapshots.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveSnapshotIdx((prev) =>
                            prev === 0 ? buildSnapshots.length - 1 : prev - 1
                          )
                        }
                        className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-gray-900 shadow-lg flex items-center justify-center transition cursor-pointer"
                        aria-label="Previous build angle"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveSnapshotIdx((prev) =>
                            prev === buildSnapshots.length - 1 ? 0 : prev + 1
                          )
                        }
                        className="absolute right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-gray-900 shadow-lg flex items-center justify-center transition cursor-pointer"
                        aria-label="Next build angle"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </>
                  )}

                  {/* Bottom Angle Label */}
                  {currentSnap && (
                    <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between z-10">
                      <span className="bg-black/70 backdrop-blur-xs text-white text-xs font-semibold px-3.5 py-1.5 rounded-full">
                        {currentSnap.label || `Angle ${activeSnapshotIdx + 1}`}
                      </span>
                      {buildSnapshots.length > 1 && (
                        <span className="bg-black/70 backdrop-blur-xs text-white/90 text-xs font-medium px-3 py-1.5 rounded-full">
                          {activeSnapshotIdx + 1} / {buildSnapshots.length}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Left & Right Captured Angle Thumbnails */}
                {hasSnapshots && buildSnapshots.length > 1 && (
                  <div className="grid grid-cols-2 gap-3">
                    {buildSnapshots.map((snap, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveSnapshotIdx(idx)}
                        className={`relative rounded-2xl overflow-hidden border-2 transition cursor-pointer h-28 sm:h-32 bg-gray-900 ${
                          activeSnapshotIdx === idx
                            ? "border-[#f9c821] ring-2 ring-[#f9c821]/40 shadow-md"
                            : "border-gray-200 hover:border-amber-300 opacity-80 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={snap.dataUrl}
                          alt={snap.label || `View ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-2 left-2 bg-black/75 text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                          {snap.label || `View ${idx + 1}`}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            );
          })()}
        </div>

        {/* RIGHT: Cart Details, Shipping Address & Payment Form */}
        <div className="lg:w-[40%] w-full">
          <div className="lg:sticky lg:top-[190px] space-y-6">

            {/* Selection Header */}
            <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
              <div className="flex justify-between items-center mb-6 border-b border-gray-200 pb-4">
                <h2 className="text-sm font-bold tracking-[0.2em] text-[#f9c821] uppercase flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4" /> Your Selection
                </h2>
                {items.length > 0 && (
                  <button
                    onClick={() => clearCart()}
                    className="text-xs text-red-600 hover:text-red-500 transition-colors font-bold tracking-wider"
                  >
                    CLEAR CART
                  </button>
                )}
              </div>

              {/* Cart Items List */}
              <div className="space-y-3 max-h-[350px] overflow-y-auto pr-2">
                {items.length > 0 ? (
                  items.map((item) => {
                    const maxStock = item.stock || 0;
                    const { enabled: moqEnabled, moqQty, discountPercent, pricingMode } = getMoqConfig(item);
                    const mtoCfg = getMtoConfig(item);
                    const strictMto = isStrictMtoProduct(item);
                    const mtoStatus = evaluateMtoStatus(item, item.qty);
                    const singleUnitPrice = getSingleUnitPrice(item);
                    const wholesaleUnitPrice = getWholesaleUnitPrice(item);
                    const moqDiscounted = isMoqDiscountActive(item, item.qty);
                    const singleSurcharge = !strictMto && isSingleUnitSurchargeActive(item, item.qty);
                    const badgeText = getMoqBadgeText(item, true);
                    const nextQty = getNextAllowedQty(item.qty, item);
                    const prevQty = getPrevAllowedQty(item.qty, item);
                    // Allow exceeding stock when MTO is enabled (switches full line to MTO without touching in-stock units)
                    const canIncrease = mtoCfg.mtoEnabled || maxStock <= 0 || nextQty <= maxStock;

                    return (
                      <div
                        key={item.id}
                        className="flex flex-col bg-gray-50 border border-gray-200 p-3.5 rounded-xl hover:bg-gray-100 transition-colors gap-2.5 shadow-sm"
                      >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 flex-1">
                            <div>
                              <p className="text-xs font-bold text-gray-800 uppercase leading-tight">
                                {item.name}
                              </p>
                              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                <span className="text-xs font-semibold text-gray-700">
                                  ${Number(item.price).toFixed(2)} / ea
                                </span>
                                {moqDiscounted && (
                                  <>
                                    <span className="text-[11px] text-gray-400 line-through">
                                      ${singleUnitPrice.toFixed(2)}
                                    </span>
                                    <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">
                                      {badgeText}
                                    </span>
                                  </>
                                )}
                                {singleSurcharge && (
                                  <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                                    +{discountPercent}% 1-PC
                                  </span>
                                )}
                              </div>
                              {maxStock > 0 && (
                                <p className="text-[11px] text-gray-400 mt-0.5">
                                  Stock: {maxStock}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between md:justify-end gap-3">
                            <div className="flex items-center bg-white border border-gray-300 rounded-lg px-2 py-1 shadow-sm">
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, prevQty, "down")}
                                className="px-2 text-gray-600 hover:text-gray-900 font-bold text-sm"
                              >
                                -
                              </button>
                              <span className="text-xs font-bold min-w-[1.5rem] text-center">
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, nextQty, "up")}
                                className="px-2 text-gray-600 hover:text-gray-900 font-bold text-sm disabled:opacity-40"
                                disabled={!canIncrease}
                              >
                                +
                              </button>
                            </div>

                            <p className="text-xs font-bold min-w-[3.5rem] text-right text-[#f9c821]">
                              ${(Number(item.price) * item.qty).toFixed(2)}
                            </p>

                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              className="text-red-500 hover:text-red-700 transition-colors p-1"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {(moqEnabled || strictMto) && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-200/80 text-[11px]">
                            <div className="flex items-center gap-1.5">
                              {!strictMto && (
                                <button
                                  type="button"
                                  onClick={() => updateQty(item.id, 1, "down")}
                                  className={`px-2 py-0.5 rounded font-semibold border transition ${
                                    item.qty === 1
                                      ? "bg-[#f9c821] text-black border-[#f9c821]"
                                      : "bg-white text-gray-600 border-gray-300 hover:border-amber-400"
                                  }`}
                                >
                                  1 pc{pricingMode === "SURCHARGE" && discountPercent > 0 ? ` (+${discountPercent}%)` : ""} (${singleUnitPrice.toFixed(2)})
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={!mtoCfg.mtoEnabled && maxStock > 0 && moqQty > maxStock}
                                onClick={() => updateQty(item.id, Math.max(strictMto ? mtoCfg.mtoMoqQuantity : moqQty, item.qty), "up")}
                                className={`px-2 py-0.5 rounded font-semibold border transition disabled:opacity-40 ${
                                  item.qty >= (strictMto ? mtoCfg.mtoMoqQuantity : moqQty)
                                    ? "bg-emerald-600 text-white border-emerald-600"
                                    : "bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                                }`}
                              >
                                {strictMto
                                  ? `${mtoCfg.mtoMoqQuantity}+ pcs (MTO)`
                                  : pricingMode === "SURCHARGE"
                                  ? `${moqQty}+ pcs (Wholesale — $${wholesaleUnitPrice.toFixed(2)}/ea)`
                                  : `${moqQty}+ pcs (${discountPercent}% off — $${wholesaleUnitPrice.toFixed(2)}/ea)`}
                              </button>
                            </div>
                            <span className="text-gray-500">
                              {strictMto
                                ? `MTO min ${mtoCfg.mtoMoqQuantity} pcs (1–${mtoCfg.mtoMoqQuantity - 1} N/A)`
                                : `Per color only${moqQty > 2 ? ` (qty 2–${moqQty - 1} N/A)` : ""}`}
                            </span>
                          </div>
                        )}

                        {/* Made to Order (MTO) Banner & 4-Week Delivery Prompt */}
                        <MadeToOrderBanner mtoStatus={mtoStatus} qty={item.qty} />

                        {/* Custom User Logo Attachment (Green Grass — Soft Coolers, Bag Covers, etc.) */}
                        {Boolean(item.logoEligible) && (
                          <div className="pt-2.5 border-t border-gray-200/80 space-y-2">
                            {(() => {
                              const maxAllowed = Math.max(1, Number(item.maxLogos || 1));
                              const attached = Array.isArray(item.selectedLogos) ? item.selectedLogos : [];
                              const isUploadingThis = quickUploadItemId === item.id;

                              return (
                                <>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-bold text-gray-800 flex items-center gap-1.5">
                                      <ImageIcon className="w-3.5 h-3.5 text-[#f9c821]" />
                                      Custom Logo ({attached.length}/{maxAllowed} selected)
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setQuickUploadItemId(isUploadingThis ? null : item.id);
                                        setQuickUploadError("");
                                        setQuickLogoName("");
                                        setQuickLogoFile(null);
                                      }}
                                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 hover:text-black"
                                    >
                                      {isUploadingThis ? (
                                        <>
                                          <X className="w-3 h-3" /> Close
                                        </>
                                      ) : (
                                        <>
                                          <Plus className="w-3 h-3" /> Upload New Logo
                                        </>
                                      )}
                                    </button>
                                  </div>

                                  {isUploadingThis && (
                                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 space-y-2">
                                      {quickUploadError && (
                                        <p className="text-[11px] text-red-600">{quickUploadError}</p>
                                      )}
                                      <input
                                        type="text"
                                        placeholder="Logo name (e.g. Club Crest)"
                                        value={quickLogoName}
                                        onChange={(e) => setQuickLogoName(e.target.value)}
                                        className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-md bg-white"
                                      />
                                      <input
                                        type="file"
                                        accept={ACCEPTED_LOGO_EXTS}
                                        onChange={(e) => {
                                          const f = e.target.files?.[0] || null;
                                          setQuickLogoFile(f);
                                          if (f && !quickLogoName.trim()) {
                                            setQuickLogoName(f.name.replace(/\.[^.]+$/, ""));
                                          }
                                        }}
                                        className="w-full text-[11px]"
                                      />
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-[10px] text-gray-500">
                                          PNG, JPG, SVG, PDF, AI, EPS, DST
                                        </span>
                                        <button
                                          type="button"
                                          disabled={quickUploading || !quickLogoFile}
                                          onClick={() => handleQuickLogoUpload(item)}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#f9c821] hover:bg-[#e8b71d] text-black text-[11px] font-bold disabled:opacity-50"
                                        >
                                          <Upload className="w-3 h-3" />
                                          {quickUploading ? "Uploading..." : "Upload & Attach"}
                                        </button>
                                      </div>
                                    </div>
                                  )}

                                  {logosLoading ? (
                                    <p className="text-[11px] text-gray-400">Loading your Logo Library...</p>
                                  ) : userLogos.length === 0 ? (
                                    <p className="text-[11px] text-gray-500">
                                      No saved logos yet. Click <strong>+ Upload New Logo</strong> above or manage logos in your{" "}
                                      <button
                                        type="button"
                                        onClick={() => navigate("/profile?tab=logos")}
                                        className="underline text-amber-800 font-semibold"
                                      >
                                        Logo Library
                                      </button>
                                      .
                                    </p>
                                  ) : (
                                    <div className="flex flex-wrap gap-1.5">
                                      {userLogos.map((logo) => {
                                        const isSelected = attached.some((l) => l.id === logo.id);
                                        const isImg = PREVIEWABLE_LOGO_TYPES.has((logo.fileType || "").toUpperCase());
                                        const limitReached = !isSelected && maxAllowed > 1 && attached.length >= maxAllowed;
                                        return (
                                          <button
                                            key={logo.id}
                                            type="button"
                                            disabled={limitReached}
                                            onClick={() => toggleItemLogo(item, logo)}
                                            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-medium transition disabled:opacity-40 ${
                                              isSelected
                                                ? "bg-[#f9c821]/25 border-[#f9c821] text-black shadow-xs"
                                                : "bg-white border-gray-300 text-gray-700 hover:border-amber-400"
                                            }`}
                                          >
                                            {isImg ? (
                                              <img
                                                src={`${API_HOST}${logo.fileUrl}`}
                                                alt={logo.name}
                                                className="w-4 h-4 object-contain rounded bg-white"
                                              />
                                            ) : (
                                              <FileText className="w-3.5 h-3.5 text-amber-600" />
                                            )}
                                            <span className="max-w-[110px] truncate">{logo.name}</span>
                                            {isSelected && <Check className="w-3 h-3 text-emerald-700 shrink-0" />}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}

                                  {attached.length > 0 && (
                                    <div className="space-y-1.5 pt-1">
                                      {attached.map((sel, idx) => (
                                        <div key={sel.id} className="flex items-center gap-2 text-[11px]">
                                          <span className="font-semibold text-gray-700 shrink-0">
                                            Logo {attached.length > 1 ? `#${idx + 1}` : ""}: {sel.name}
                                          </span>
                                          <input
                                            type="text"
                                            placeholder="Placement note (optional, e.g. Front)"
                                            value={sel.placement || ""}
                                            onChange={(e) => updateLogoPlacement(item, sel.id, e.target.value)}
                                            className="flex-1 px-2 py-0.5 text-[11px] border border-gray-300 rounded bg-white"
                                          />
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center text-gray-600 py-12 border-2 border-dashed border-gray-300 rounded-xl bg-gray-50">
                    <p className="mb-4 text-sm font-medium">No items selected.</p>
                    <a
                      href="/greengrass/brand/ClubCar"
                      className="text-[#f9c821] hover:text-gray-900 underline text-xs font-bold tracking-widest"
                    >
                      BUILD YOUR CART
                    </a>
                  </div>
                )}
              </div>

              {/* Subtotal, Shipping, Total */}
              {items.length > 0 && (
                <div className="mt-6 pt-4 border-t border-gray-200 space-y-2">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-xs font-bold text-gray-600 tracking-widest uppercase">
                      Subtotal
                    </span>
                    <span className="font-semibold text-gray-800">
                      ${subtotal.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-xs font-bold text-gray-600 tracking-widest uppercase">
                      Shipping
                    </span>
                    <span className="font-semibold text-gray-900">
                      {shippingLoading ? (
                        <span className="text-yellow-600 animate-pulse text-xs font-normal">Calculating...</span>
                      ) : shippingCost > 0 ? (
                        <span>${shippingCost.toFixed(2)}</span>
                      ) : (
                        <span className="text-gray-400 text-xs font-normal">Enter address</span>
                      )}
                    </span>
                  </div>

                  {/* Compact Shipping Method Selector right in Order Summary */}
                  {shippingRates.length > 0 && (
                    <div className="pt-1 pb-1">
                      <div className="relative">
                        <select
                          value={shippingServiceName}
                          onChange={(e) => {
                            const selected = shippingRates.find((r) => r.serviceName === e.target.value);
                            if (selected) {
                              setShippingCost(selected.cost);
                              setShippingServiceName(selected.serviceName);
                            }
                          }}
                          className="w-full text-xs font-medium text-gray-800 bg-gray-50/90 hover:bg-gray-100 border border-gray-300 rounded-lg py-2 pl-2.5 pr-8 cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#f9c821] focus:border-[#f9c821] transition-all appearance-none"
                        >
                          {shippingRates.map((rate) => {
                            const isGround = rate.serviceName.toLowerCase().includes('ground');
                            const isOvernight = rate.serviceName.toLowerCase().includes('overnight');
                            const speed = isGround
                              ? 'Standard 1–5 Days'
                              : isOvernight
                              ? 'Next Day'
                              : rate.serviceName.includes('2Day')
                              ? '2-Day Air'
                              : '3-Day Air';
                            return (
                              <option key={rate.serviceCode || rate.serviceName} value={rate.serviceName}>
                                {rate.serviceName} (${rate.cost.toFixed(2)}) — {speed}
                              </option>
                            );
                          })}
                        </select>
                        <ChevronDown className="w-4 h-4 text-gray-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  )}
                  <div className="border-t border-gray-200 pt-3 flex justify-between items-center">
                    <span className="text-xs font-bold text-gray-900 tracking-widest uppercase">
                      Total
                    </span>
                    <span className="text-2xl font-serif font-bold text-gray-900">
                      ${finalTotal.toFixed(2)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Combined Address & Payment Card */}
            {items.length > 0 && (
              <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-6">
                {/* Shipping & Billing Address Section */}
                <div>
                  <h2 className="font-bold text-gray-800 text-base mb-4 flex items-center gap-2 tracking-wide uppercase">
                    Shipping &amp; Billing Address
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        placeholder="John Doe"
                        value={shippingAddress.fullName}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, fullName: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#f9c821] bg-white transition-colors"
                        required
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Street Address *
                      </label>
                      <input
                        type="text"
                        placeholder="123 Main St"
                        value={shippingAddress.address1}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, address1: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#f9c821] bg-white transition-colors mb-2"
                        required
                      />
                      <input
                        type="text"
                        placeholder="Apt, Suite, Unit (optional)"
                        value={shippingAddress.address2}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, address2: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#f9c821] bg-white transition-colors"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Country *
                      </label>
                      <select
                        value={shippingAddress.country || ''}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, country: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#f9c821] bg-white transition-colors font-medium"
                        required
                      >
                        {countriesLoading ? (
                          <option value="">Loading countries...</option>
                        ) : availableCountries.length === 0 ? (
                          <option value="">No shipping countries available</option>
                        ) : (
                          availableCountries.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.name}
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        City *
                      </label>
                      <input
                        type="text"
                        placeholder="New York"
                        value={shippingAddress.city}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, city: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#f9c821] bg-white transition-colors"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        State / Province *
                      </label>
                      <input
                        type="text"
                        placeholder="NY"
                        value={shippingAddress.state}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, state: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#f9c821] bg-white transition-colors"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Zip / Postal Code *
                      </label>
                      <input
                        type="text"
                        placeholder="10001"
                        value={shippingAddress.zip}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, zip: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#f9c821] bg-white transition-colors"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Phone Number
                      </label>
                      <input
                        type="text"
                        placeholder="+1 (555) 000-0000"
                        value={shippingAddress.phone}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, phone: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#f9c821] bg-white transition-colors"
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-gray-200 pt-6">
                  {gatewayLoading ? (
                    <div className="flex items-center justify-center py-8 gap-3 text-gray-400">
                      <Loader2 size={20} className="animate-spin" />
                      <span className="text-sm">Loading payment options…</span>
                    </div>
                  ) : (
                    /* ── DIME / NMI ── */
                    <form id="dime-payment-form" onSubmit={handleDimeSubmit}>
                      {bypassPayment && (
                        <div className="bg-amber-50 border border-amber-300 text-amber-900 px-4 py-3 rounded-xl text-xs mb-4 flex items-center gap-2.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse flex-shrink-0" />
                          <span>
                            <strong>Payment Bypass Active (.env):</strong> Gateway card charge is disabled. Clicking Place Order will directly create the order in DB and trigger Fishbowl sync!
                          </span>
                        </div>
                      )}
                      {/* Title & Card Icons inline */}
                      <div className="flex items-center gap-2 mb-3">
                        <h3 className="font-bold text-gray-900 text-sm tracking-wide">
                          Credit card
                        </h3>
                        <div className="flex items-center gap-1">
                          <img src="https://img.icons8.com/color/32/visa.png" alt="Visa" className="h-5 opacity-90" />
                          <img src="https://img.icons8.com/color/32/mastercard.png" alt="Mastercard" className="h-5 opacity-90" />
                          <img src="https://img.icons8.com/color/32/amex.png" alt="Amex" className="h-5 opacity-90" />
                          <img src="https://img.icons8.com/color/32/discover.png" alt="Discover" className="h-5 opacity-90" />
                        </div>
                      </div>

                      {/* Error alert */}
                      {dimeError && (
                        <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs mb-4">
                          <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
                          <span>{dimeError}</span>
                        </div>
                      )}

                      {/* Shaded Inner Card Box */}
                      {!bypassPayment ? (
                      <div className="bg-[#e9e8f0]/70 p-4 sm:p-5 rounded-2xl border border-gray-200/80 mb-5">
                        <p className="text-xs text-gray-500 mb-4 font-medium">
                          Pay with your credit card
                        </p>

                        {/* Loading overlay while CollectJS loads */}
                        {!collectJsReady && (
                          <div className="flex items-center gap-2 text-gray-400 text-xs mb-4">
                            <Loader2 size={14} className="animate-spin" />
                            Securing payment fields…
                          </div>
                        )}

                        {/* Card Number */}
                        <div className="mb-4">
                          <label className="block text-xs font-semibold text-gray-700 mb-1">
                            Card Number <span className="text-red-600">*</span>
                          </label>
                          <div id="collect-ccnumber" className="w-full" style={{ height: '40px' }} />
                        </div>

                        {/* Expiry + CVV row */}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">
                              Expiry Date <span className="text-red-600">*</span>
                            </label>
                            <div id="collect-ccexp" className="w-full" style={{ height: '40px' }} />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">
                              Card Code (CVC) <span className="text-red-600">*</span>
                            </label>
                            <div id="collect-cvv" className="w-full" style={{ height: '40px' }} />
                          </div>
                        </div>
                      </div>
                      ) : (
                        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 mb-5 text-center">
                          <p className="text-amber-900 font-bold text-sm mb-1">
                            Test Mode Active: No Card Details Required
                          </p>
                          <p className="text-amber-700 text-xs">
                            Credit card charge is bypassed. Clicking the button below will immediately create the order in the database, decrement stock, and sync to Fishbowl.
                          </p>
                        </div>
                      )}

                      {/* Pay button */}
                      <button
                        id="dime-pay-btn"
                        type="submit"
                        disabled={(!bypassPayment && !collectJsReady) || processing}
                        className="w-full py-4 bg-[#f9c821] hover:bg-yellow-500 active:bg-yellow-600
                                   text-white font-bold rounded-xl transition-all shadow-md
                                   flex items-center justify-center gap-2
                                   disabled:opacity-60 disabled:cursor-not-allowed text-sm uppercase tracking-widest"
                      >
                        {processing ? (
                          <>
                            <Loader2 size={18} className="animate-spin" />
                            {bypassPayment ? 'Placing Order…' : 'Authorizing Payment…'}
                          </>
                        ) : bypassPayment ? (
                          <>
                            <CheckCircle2 size={16} />
                            Place Order (${(subtotal + (shippingCost || 0)).toFixed(2)}) — Bypass Payment
                          </>
                        ) : (
                          <>
                            <Lock size={16} />
                            Pay ${(subtotal + (shippingCost || 0)).toFixed(2)} Securely
                          </>
                        )}
                      </button>

                      <p className="text-center text-xs text-gray-400 mt-3 flex items-center justify-center gap-1">
                        <ShieldCheck size={13} className="text-green-500" />
                        Card details are tokenized &amp; never stored on our servers
                      </p>
                    </form>
                  )}
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}
