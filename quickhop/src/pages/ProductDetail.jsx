import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { BASE_API, API_HOST } from "../utils/api";
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";
import { useCart } from "../context/CartContext";
import {
  getMoqConfig,
  getMtoConfig,
  isStrictMtoProduct,
  evaluateMtoStatus,
  getBasePrice,
  getSingleUnitPrice,
  getWholesaleUnitPrice,
  getEffectiveUnitPrice,
  getNextAllowedQty,
  getPrevAllowedQty,
  isMoqDiscountActive,
  isSingleUnitSurchargeActive,
  getMoqBadgeText,
} from "../utils/moq";
import MadeToOrderBanner, { MadeToOrderIcon } from "../components/common/MadeToOrderBadge";
import SEO from "../components/common/SEO";

const COLOR_HEX_MAP = {
  black: "#18181A",
  beige: "#D4C4A8",
  burberry: "#2E3B4E",
  midnight: "#22262B",
  rift: "#4C5148",
  strata: "#5C5447",
  tan: "#C9B28A",
  navy: "#1E2E4A",
  green: "#254A33",
  white: "#F5F5F5",
  gray: "#7D828A",
  grey: "#7D828A",
  red: "#9B2C2C",
};

function getColorSwatchHex(colorName) {
  const key = String(colorName || "").trim().toLowerCase();
  return COLOR_HEX_MAP[key] || "#9CA3AF";
}

export default function ProductDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const { addToCart } = useCart();

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const isId = /^\d+$/.test(slug);
        const endpoint = isId ? `/product/${slug}` : `/product/slug/${slug}`;

        const res = await fetch(`${BASE_API}${endpoint}`);
        if (!res.ok) throw new Error("Failed to load product");
        const data = await res.json();
        setProduct(data);
        setActiveImage(0);
        if (isStrictMtoProduct(data)) {
          setQuantity(getMtoConfig(data).mtoMoqQuantity);
        } else {
          setQuantity(1);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [slug]);

  if (loading) {
    return (
      <div className="p-10 text-center text-gray-600">Loading product...</div>
    );
  }

  if (error || !product) {
    return (
      <div className="p-10 text-center text-red-600 font-medium">
        Product not found
      </div>
    );
  }


  //   const getCart = () => {
  //   try {
  //     return JSON.parse(localStorage.getItem("cart")) || [];
  //   } catch {
  //     return [];
  //   }
  // };

  // const saveCart = (cart) => {
  //   localStorage.setItem("cart", JSON.stringify(cart));
  // };
  // const handleAddToCart = () => {
  //   const cart = getCart();

  //   const existingItem = cart.find((item) => item.id === product.id);

  //   if (existingItem) {
  //     existingItem.quantity += quantity;
  //   } else {
  //     cart.push({
  //       id: product.id,
  //       name: product.name,
  //       price: product.salePrice,
  //       image: product.imageOne,
  //       brand: product.brand?.name,
  //       model: product.model?.name,
  //       quantity,
  //     });
  //   }

  //   saveCart(cart);

  // };

  const images = [
    product.imageOne,
    product.imageTwo,
    product.imageThree,
    product.imageFour,
  ].filter(Boolean);

  const altTexts = [
    product.imgAltOne,
    product.imgAltTwo,
    product.imgAltThree,
    product.imgAltFour,
  ].filter((_, i) => [product.imageOne, product.imageTwo, product.imageThree, product.imageFour][i]);

  const strictMto = isStrictMtoProduct(product);
  const mtoStatus = evaluateMtoStatus(product, quantity);
  const isOutOfStock = product.stock === 0 && !strictMto && !getMtoConfig(product).mtoEnabled;

  return (
    <>
      <SEO data={product} />
      <div className="bg-[#f9c821] border-b border-gray-200 sticky top-45 z-10 mb-6 hidden md:block">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between text-sm ">
          <nav className="flex items-center gap-1.5 text-white">
            <a
              href="/quick-shop/"
              onClick={(e) => {
                e.preventDefault();
                navigate("/");
                window.history.replaceState(null, "", "/quick-shop/");
              }}
              className="hover:text-black"
            >
              Home
            </a>
            <ChevronRight size={14} />
            <Link to="/shop" className="hover:text-black">
              Shop
            </Link>
            <ChevronRight size={14} />
            <Link to={`/shop/${encodeURIComponent(product.brand?.name)}`} className="hover:text-black">
              {product.brand?.name}
            </Link>
            <ChevronRight size={14} />
            <Link to={`/shop/${encodeURIComponent(product.brand?.name)}/${product.model?.id}`} className="hover:text-black">
              {product.model?.name}
            </Link>
            <ChevronRight size={14} />
            <span className="font-medium text-text-white">{product.name}</span>
          </nav>
        </div>
      </div>
      <div className="max-w-7xl mx-auto  py-12 md:py-12 px-8 mt-10">
        {/* Breadcrumb */}

        <div className="grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] gap-10 ">
          {/* <div className="w-100 mx-auto md:w-full md:mx-0 ">
            <div className="relative bg-gray-50 rounded-2xl overflow-hidden shadow-lg">
              <div className="w-full bg-white p-10 flex justify-center items-center h-[350px] md:h-[580px] lg:h-[650px] transition-all duration-300">

                <img
                  src={`${API_HOST}/uploads/products/${images[activeImage]}`}
                  alt={altTexts[activeImage] || product.seoTitle || product.name}
                  className="max-w-full max-h-full object-contain"
                />

              </div>
              {isOutOfStock && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                  <span className="bg-red-600 text-white text-2xl font-bold px-8 py-3 rounded-lg rotate-[-15deg] shadow-lg">
                    SOLD OUT
                  </span>
                </div>
              )}

              {images.length > 1 && (
                <button
                  onClick={() =>
                    setActiveImage((prev) =>
                      prev === 0 ? images.length - 1 : prev - 1
                    )
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white p-2 rounded-full shadow"
                >
                  <ArrowLeft />
                </button>
              )}

              {images.length > 1 && (
                <button
                  onClick={() =>
                    setActiveImage((prev) =>
                      prev === images.length - 1 ? 0 : prev + 1
                    )
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white p-2 rounded-full shadow"
                >
                  <ArrowRight />
                </button>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex gap-3 mt-4 justify-center">
                {images.map((img, index) => (
                  <button
                    key={index}
                    onClick={() => setActiveImage(index)}
                    className={`border-2 rounded-lg overflow-hidden w-20 h-20 ${activeImage === index
                      ? "border-[#f9c821]"
                      : "border-transparent"
                      }`}
                  >
                    <img
                      src={`${API_HOST}/uploads/products/${img}`}
                      alt={altTexts[index] || `${product.seoTitle || product.name} thumbnail ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div> */}
          <div className="w-100 mx-auto md:w-full md:mx-0">
            <div className="relative bg-white rounded-2xl overflow-hidden shadow-lg flex">
              <div className="h-inherit flex justify-center items-center">

                {images.length > 1 && (
                  <div className="flex flex-col gap-3 p-3 ">
                    {images.map((img, index) => (
                      <button
                        key={index}
                        onClick={() => setActiveImage(index)}
                        className={`border-2 rounded-lg overflow-hidden w-16 h-16 ${activeImage === index
                          ? "border-[#f9c821]"
                          : "border-transparent"
                          }`}
                      >
                        <img
                          src={`${API_HOST}/uploads/products/${img}`}
                          alt={
                            altTexts[index] ||
                            `${product.seoTitle || product.name} thumbnail ${index + 1}`
                          }
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex-1 flex justify-center items-center bg-white p-10 h-[350px] md:h-[580px] lg:h-[650px] transition-all duration-300 relative">

                <img
                  src={`${API_HOST}/uploads/products/${images[activeImage]}`}
                  alt={altTexts[activeImage] || product.seoTitle || product.name}
                  className="max-w-full max-h-full object-contain"
                />

                {/* SOLD OUT */}
                {isOutOfStock && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                    <span className="bg-red-600 text-white text-2xl font-bold px-8 py-3 rounded-lg rotate-[-15deg] shadow-lg">
                      SOLD OUT
                    </span>
                  </div>
                )}

                {/* MADE TO ORDER ICON BADGE */}
                {mtoStatus.isMto && (
                  <div className="absolute top-4 right-4 bg-white/95 backdrop-blur-xs rounded-2xl p-2 shadow-lg border border-amber-300">
                    <MadeToOrderIcon className="w-16 h-16 text-black" />
                  </div>
                )}

                {/* Prev */}
                {images.length > 1 && (
                  <button
                    onClick={() =>
                      setActiveImage((prev) =>
                        prev === 0 ? images.length - 1 : prev - 1
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white p-2 rounded-full shadow"
                  >
                    <ArrowLeft />
                  </button>
                )}

                {/* Next */}
                {images.length > 1 && (
                  <button
                    onClick={() =>
                      setActiveImage((prev) =>
                        prev === images.length - 1 ? 0 : prev + 1
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white p-2 rounded-full shadow"
                  >
                    <ArrowRight />
                  </button>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-col w-full">
            <h1 className="text-3xl md:text-4xl font-bold mb-2">
              {product.name}
            </h1>

            <div className="flex items-center gap-2 mb-1">
              <div className="flex text-yellow-400 text-xl">
                ★★★★★ <span className="text-gray-400 ml-1">(0)</span>
              </div>
              <span className="text-gray-500 text-sm">
                (0 customer reviews)
              </span>
            </div>

            <p className="mb-4 text-black underline">
              Supplied and Shipped by{" "}
              <span className="font-medium">Club Pro</span>
            </p>

            <div
              className="text-gray-600 mb-6 space-y-2"
              dangerouslySetInnerHTML={{ __html: product.description }}
            />

            {/* Color / Fabric Swatch Selector (Multiple Color Variants) */}
            {Array.isArray(product.colorVariants) && product.colorVariants.length > 1 ? (
              <div className="mb-5">
                <p className="text-sm font-semibold text-gray-800 mb-2">
                  Color / Fabric: <span className="text-amber-700">{product.color || "Standard"}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.colorVariants.map((variant) => {
                    const isSelected = variant.id === product.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => {
                          if (!isSelected) {
                            navigate(`/product/${variant.slug || variant.id}`);
                          }
                        }}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                          isSelected
                            ? "border-[#f9c821] bg-amber-50 text-black ring-2 ring-[#f9c821]/40"
                            : "border-gray-300 bg-white text-gray-700 hover:border-amber-400"
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-black/25 shrink-0"
                          style={{ backgroundColor: getColorSwatchHex(variant.color) }}
                        />
                        <span>{variant.color || "Standard"}</span>
                        {isStrictMtoProduct(variant) && (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                            MTO
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : product.color ? (
              <div className="mb-4 flex items-center gap-2 text-sm">
                <span className="font-semibold text-gray-700">Color:</span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-gray-300 bg-gray-50 text-xs font-medium text-gray-800">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/20"
                    style={{ backgroundColor: getColorSwatchHex(product.color) }}
                  />
                  {product.color}
                </span>
              </div>
            ) : null}

            {/* Made to Order (MTO) Prompt Banner */}
            <MadeToOrderBanner mtoStatus={mtoStatus} qty={quantity} />

            {(() => {
              const { enabled: moqEnabled, moqQty, discountPercent, pricingMode } = getMoqConfig(product);
              const mtoCfg = getMtoConfig(product);
              const basePrice = getBasePrice(product);
              const singleUnitPrice = getSingleUnitPrice(product);
              const wholesaleUnitPrice = getWholesaleUnitPrice(product);
              const activeUnitPrice = getEffectiveUnitPrice(product, quantity);
              const moqDiscounted = isMoqDiscountActive(product, quantity) && !mtoCfg.mtoPrice;
              const singleSurchargeActive = !strictMto && isSingleUnitSurchargeActive(product, quantity);
              const badgeText = getMoqBadgeText(product, false);

              return (
                <>
                  <div className="flex items-baseline gap-3 mb-2 flex-wrap">
                    <span className="text-4xl md:text-5xl font-bold text-[#f9c821]">
                      ${activeUnitPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span className="text-sm text-gray-500">/ pc</span>
                    {moqDiscounted && (
                      <>
                        <span className="text-lg text-gray-400 line-through">
                          ${singleUnitPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className="text-xs font-bold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full">
                          {badgeText}
                        </span>
                      </>
                    )}
                    {singleSurchargeActive && (
                      <span className="text-xs font-bold bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full">
                        SINGLE UNIT (+{discountPercent}%)
                      </span>
                    )}
                  </div>

                  {(moqEnabled || strictMto) && (
                    <div className="mb-5 p-3.5 rounded-xl border border-amber-200 bg-amber-50/70 space-y-2.5">
                      <div className="flex flex-wrap gap-2">
                        {!strictMto && (
                          <button
                            type="button"
                            onClick={() => setQuantity(1)}
                            className={`px-3.5 py-2 rounded-lg text-sm font-semibold border transition cursor-pointer ${
                              quantity === 1
                                ? "bg-[#f9c821] text-black border-[#f9c821] shadow-sm"
                                : "bg-white text-gray-700 border-gray-300 hover:border-amber-400"
                            }`}
                          >
                            1 pc{pricingMode === "SURCHARGE" && discountPercent > 0 ? ` (+${discountPercent}%)` : ""} — ${singleUnitPrice.toFixed(2)}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const targetMin = strictMto ? mtoCfg.mtoMoqQuantity : moqQty;
                            setQuantity(quantity >= targetMin ? quantity : targetMin);
                          }}
                          className={`px-3.5 py-2 rounded-lg text-sm font-semibold border transition cursor-pointer ${
                            quantity >= (strictMto ? mtoCfg.mtoMoqQuantity : moqQty)
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                              : "bg-white text-gray-700 border-gray-300 hover:border-emerald-500"
                          }`}
                        >
                          {strictMto
                            ? `${mtoCfg.mtoMoqQuantity}+ pcs (Made to Order) — $${getEffectiveUnitPrice(product, mtoCfg.mtoMoqQuantity).toFixed(2)}/ea`
                            : pricingMode === "SURCHARGE"
                            ? `${moqQty}+ pcs (Wholesale) — $${wholesaleUnitPrice.toFixed(2)}/ea`
                            : `${moqQty}+ pcs (Save ${discountPercent}%) — $${wholesaleUnitPrice.toFixed(2)}/ea`}
                        </button>
                      </div>
                      <p className="text-xs text-amber-900/80">
                        {strictMto ? (
                          <>
                            Made to Order: Minimum order is <strong>{mtoCfg.mtoMoqQuantity}+ pcs</strong> (quantities 1–{mtoCfg.mtoMoqQuantity - 1} are disabled). Estimated delivery: <strong>{mtoCfg.mtoLeadTimeWeeks} weeks</strong>.
                          </>
                        ) : pricingMode === "SURCHARGE" ? (
                          <>
                            Wholesale MOQ: Order <strong>{moqQty}+ pcs</strong> at wholesale price (<strong>${wholesaleUnitPrice.toFixed(2)}/ea</strong>) or <strong>1 pc</strong> at single-unit pricing (<strong>+{discountPercent}%</strong>)
                            {moqQty > 2 ? ` (quantities 2–${moqQty - 1} are not available)` : ""}. MOQ applies per color and cannot be combined.
                          </>
                        ) : (
                          <>
                            Wholesale MOQ: Order <strong>1 pc</strong> at regular price or <strong>{moqQty}+ pcs</strong> for <strong>{discountPercent}% off</strong>
                            {moqQty > 2 ? ` (quantities 2–${moqQty - 1} are not available)` : ""}. MOQ applies per color and cannot be combined.
                          </>
                        )}
                      </p>
                    </div>
                  )}

                  <div className="flex items-center gap-4 mb-6">
                    <span className="font-medium">Quantity</span>

                    <div className="flex items-center border rounded-lg overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => getPrevAllowedQty(q, product))}
                        className="px-4 py-2 text-lg hover:bg-gray-100"
                      >
                        −
                      </button>

                      <span className="px-5 font-medium">{quantity}</span>

                      <button
                        type="button"
                        onClick={() => setQuantity((q) => getNextAllowedQty(q, product))}
                        className="px-4 py-2 text-lg hover:bg-gray-100"
                      >
                        +
                      </button>
                    </div>

                    {quantity > 1 && (
                      <span className="text-sm font-semibold text-gray-700">
                        Total: ${(activeUnitPrice * quantity).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => {
                      if (isOutOfStock) return;
                      setAdded(true);
                      setTimeout(() => setAdded(false), 1800);

                      addToCart({
                        id: product.id,
                        name: product.name,
                        sku: product.sku,
                        basePrice,
                        price: activeUnitPrice,
                        moqEnabled,
                        moqQuantity: moqQty,
                        moqDiscountPercent: discountPercent,
                        moqPricingMode: pricingMode,
                        stock: product.stock,
                        color: product.color || null,
                        mtoEnabled: mtoCfg.mtoEnabled,
                        mtoAlways: mtoCfg.mtoAlways,
                        mtoThreshold: mtoCfg.mtoThreshold,
                        mtoLeadTimeWeeks: mtoCfg.mtoLeadTimeWeeks,
                        mtoMoqQuantity: mtoCfg.mtoMoqQuantity,
                        mtoPrice: mtoCfg.mtoPrice,
                        image: `${API_HOST}/uploads/products/${images[0]}`,
                        quantity: quantity,
                      });
                    }}
                    disabled={isOutOfStock}
                    className={`w-full py-5 text-xl font-bold rounded-xl transition shadow-lg ${isOutOfStock
                      ? "bg-gray-400 text-white cursor-not-allowed"
                      : added
                        ? "bg-green-500 text-white"
                        : "bg-[#f9c821] hover:bg-yellow-500 text-white"
                      }`}
                  >
                    {isOutOfStock ? "Out of Stock" : added ? "Added to Cart ✓" : "Add to Cart"}
                  </button>
                </>
              );
            })()}

            <div className="mt-8 text-sm text-gray-500">
              <p>Brand: {product.brand.name}</p>
              <p className="mt-1">Model: {product.model.name}</p>
              <p className="mt-1">Product Type: {product.productType.name}</p>
              {product.sku && <p className="mt-1">SKU: {product.sku}</p>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
