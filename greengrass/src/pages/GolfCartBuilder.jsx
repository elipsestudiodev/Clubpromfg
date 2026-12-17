import { useParams } from "react-router-dom";
import React, { useState, useEffect, useMemo } from "react";
import { Bookmark, Plus, Minus, ArrowRight, ChevronLeft, ChevronRight, BookmarkPlus } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useCart } from "../context/CartContext";
import { useNavigate } from "react-router-dom";
import cardImg from "/assets/cpm_club_car.webp";
import { api, BASE_URL, API_HOST } from "../utils/api";
import ConfiguratorIframe, { resolveConfiguratorSlug } from "../components/ConfiguratorIframe";

// Skeleton Loader Component
const SkeletonLoader = () => (
  <div className="space-y-4 animate-pulse">
    {[1, 2, 3].map((i) => (
      <div key={i} className="rounded-xl overflow-hidden border border-gray-300 bg-white shadow-md">
        <div className="w-full flex justify-between items-center px-6 py-5 bg-gray-100">
          <div className="h-4 bg-gray-300 rounded w-32"></div>
          <div className="h-5 w-5 bg-gray-300 rounded-full"></div>
        </div>
      </div>
    ))}
  </div>
);

// Full Page Loader for initial brand load
const PageLoader = () => (
  <div className="min-h-screen bg-white flex items-center justify-center">
    <div className="text-center">
      <div className="relative inline-block">
        <div className="w-20 h-20 border-4 border-gray-200 rounded-full"></div>
        <div className="absolute top-0 left-0 w-20 h-20 border-4 border-[#f9c821] rounded-full border-t-transparent animate-spin"></div>
      </div>
      <p className="mt-6 text-lg text-gray-600 font-medium">Loading your golf cart builder...</p>
    </div>
  </div>
);

export default function GolfCartBuilder() {
  const { brandSlug } = useParams();
  const [brand, setBrand] = useState(null);
  const [selectedModel, setSelectedModel] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [groupedProducts, setGroupedProducts] = useState({});
  const [loading, setLoading] = useState(true);
  const [brandLogo, setBrandLogo] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const { addItem } = useCart();
  const navigate = useNavigate();
  const [openSection, setOpenSection] = useState(null);
  const [selections, setSelections] = useState({ items: {} });

  const utilityBrand = {
    "id": 9,
    "name": "Utility",
    "createdAt": "2025-12-23T20:19:09.219Z",
    "updatedAt": "2026-01-19T16:25:56.919Z",
    "path": "/brand/utility",
    "logo": "/uploads/brands/1778779366813-87870800.png",
    "models": [
      {
        "id": 29,
        "name": "Umax",
        "brandId": 4,
        "brandName": "Yamaha",
        "createdAt": "2025-12-22T13:44:20.648Z",
        "updatedAt": "2025-12-22T13:44:20.648Z"
      },
      {
        "id": 18,
        "name": "Carryall",
        "brandId": 1,
        "brandName": "club-car",
        "createdAt": "2025-12-22T13:43:59.665Z",
        "updatedAt": "2025-12-22T13:43:59.665Z"
      }
    ]
  }

  // Fetch brand and default model
  // useEffect(() => {
  //   const fetchBrand = async () => {
  //     setGroupedProducts({});
  //     setLoading(true);
  //     try {
  //       const data = await api.get(`/brands/slug/${brandSlug}`);
  //       setBrand(data);
  //       if (data.logo) {
  //         setBrandLogo(`${data.logo}`);
  //       } else {
  //         setBrandLogo(null);
  //       }
  //       if (data.models?.length > 0) {
  //         setSelectedModel(data.models[0]);
  //       }
  //     } catch (error) {
  //       console.error("Error fetching brand:", error);
  //     } finally {
  //       setLoading(false);
  //     }
  //   };
  //   fetchBrand();
  // }, [brandSlug]);
  useEffect(() => {
    const fetchBrand = async () => {
      setGroupedProducts({});
      setLoading(true);

      try {
        // ✅ If brand is utility, use static data
        if (brandSlug === "utility") {
          setBrand(utilityBrand);
          setBrandLogo(utilityBrand.logo || null);

          // if (utilityBrand.models?.length > 0) {
          //   setSelectedModel(utilityBrand.models[0]);
          // }

          setLoading(false);
          return; // stop further execution (no API call)
        }

        // ✅ Otherwise call API
        const data = await api.get(`/brands/slug/${brandSlug}`);
        setBrand(data);

        if (data.logo) {
          setBrandLogo(`${data.logo}`);
        } else {
          setBrandLogo(null);
        }

        // if (data.models?.length > 0) {
        //   setSelectedModel(data.models[0]);
        // }

      } catch (error) {
        console.error("Error fetching brand:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchBrand();
  }, [brandSlug]);
  // Fetch model products + sahi price logic yahan lagayi
  useEffect(() => {
    if (!selectedModel?.id) {
      setGroupedProducts({});
      setOpenSection(null);
      return;
    }

    setLoading(true);

    api
      .get(`/models/${selectedModel.id}`)
      .then((modelData) => {
        const grouped = modelData.products.reduce((acc, product) => {
          const typeName = product.productType.name;

          // ────────────────────────────────────────────────
          // Yeh important change hai – price sahi decide hota hai
          let finalPrice = 0;

          if (product.salePrice && parseFloat(product.salePrice) > 0) {
            finalPrice = parseFloat(product.salePrice);
          } else if (product.regularPrice) {
            finalPrice = parseFloat(product.regularPrice);
          }
          // ────────────────────────────────────────────────

          if (!acc[typeName]) acc[typeName] = [];
          acc[typeName].push({
            ...product,
            price: finalPrice,
          });

          return acc;
        }, {});

        setGroupedProducts(grouped);
        setSelections({
          model: { name: selectedModel.name, price: selectedModel.price || 0 },
          items: {},
        });
        // Reset selected product when model changes
        setSelectedProduct(null);

        const firstCategory = Object.keys(grouped)[0];
        if (firstCategory) setOpenSection(firstCategory);
        // if (firstProduct) handleSelect(firstCategory, firstProduct);

        // console.log(grouped);
        // console.log( Object.keys(grouped)[0]);
        // console.log( Object.values(grouped)[0][0]);


      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [selectedModel]);

  const allImages = useMemo(() => {
    if (!selectedProduct) return [];
    return [
      selectedProduct.imageOne,
      selectedProduct.imageTwo,
      selectedProduct.imageThree,
      selectedProduct.imageFour,
    ].filter(Boolean);
  }, [selectedProduct]);

  const currentImage = allImages[currentIndex];

  const goToPrev = () => {
    setCurrentIndex((prev) => (prev === 0 ? allImages.length - 1 : prev - 1));
  };

  const goToNext = () => {
    setCurrentIndex((prev) => (prev === allImages.length - 1 ? 0 : prev + 1));
  };

  useEffect(() => {
    setCurrentIndex(0);
  }, [allImages.length]);

  const isSelected = (category, product) => {
    const selected = selections.items[category];
    return selected && String(selected.id) === String(product.id);
  };


  // const handleSelect = (category, product) => {
  //   const current = selections.items[category];
  //   const isSame = current && String(current.id) === String(product.id);
  //   const nextSelection = isSame ? null : product;

  //   setSelectedProduct(nextSelection);
  //   setSelections((prev) => ({
  //     ...prev,
  //     items: {
  //       ...prev.items,
  //       [category]: nextSelection,
  //     },
  //   }));
  //   setCurrentIndex(0);
  // };
  const handleSelect = (category, product) => {
    setSelections((prev) => {
      const current = prev.items[category];
      const isSame = current && String(current.id) === String(product.id);

      return {
        ...prev,
        items: {
          ...prev.items,
          [category]: isSame ? null : product, // toggle single select
        },
      };
    });

    setSelectedProduct((prev) =>
      prev && String(prev.id) === String(product.id) ? null : product
    );

    setCurrentIndex(0);
  };

  const hasOutOfStockItem = selectedProduct?.stock === 0;

  const handleSaveBuild = (e, specificProduct = null) => {
    if (e) e.stopPropagation();

    // Jo product pass hua ya last selected — sirf wohi cart mein jayega
    const productToAdd = specificProduct || selectedProduct;

    if (!productToAdd) {
      alert("Please select at least one option before proceeding to checkout.");
      return;
    }

    addItem([{ ...productToAdd, qty: 1 }]);
    navigate("/checkout");
  };

  const totalPrice = selectedProduct
    ? parseFloat(selectedProduct.price || 0).toFixed(2)
    : null;

  const configuratorSlug = resolveConfiguratorSlug(brandSlug, brand?.name);

  if (loading && !brand && !configuratorSlug) {
    return <PageLoader />;
  }

  return (
    <div className="min-h-screen bg-white text-gray-800 font-sans pt-8 pb-20">
      {/* Header */}
      <div className="container mx-auto px-6 mb-6">
        <div className="flex items-center flex-wrap gap-1 text-xs md:text-sm tracking-widest text-gray-500 mb-2">
          <span
            className="text-[#f9c821] cursor-pointer hover:underline"
            onClick={() => navigate("/")}
          >
            HOME
          </span>
          {(brand?.name || configuratorSlug) && (
            <>
              <span className="mx-1">/</span>
              <span className="text-gray-600 uppercase">{brand?.name || brandSlug}</span>
            </>
          )}
          {!configuratorSlug && selectedModel?.name && (
            <>
              <span className="mx-1">/</span>
              <span className="text-gray-600 uppercase">{selectedModel.name}</span>
            </>
          )}
          {!configuratorSlug && openSection && (
            <>
              <span className="mx-1">/</span>
              <span className="text-gray-800 uppercase font-semibold">{openSection}</span>
            </>
          )}
        </div>
        <h1 className="flex items-center justify-between text-3xl md:text-5xl font-serif font-bold">
          <div className="flex items-center gap-2">
            <span className="text-gray-900">Build Your</span>
            <span className="text-[#f9c821]">{brand?.name || brandSlug || "..."}</span>
          </div>
          {brandLogo ? (
            <img
              src={`${API_HOST}${brandLogo}`}
              alt={`${brand?.name} Logo`}
              className="h-6 md:h-10 object-contain"
            />
          ) : null}
        </h1>
        {!configuratorSlug && (
          <span className="text-gray-900 text-md mt-5">
            Note: Click the arrows to navigate through the images.
          </span>
        )}
      </div>

      {configuratorSlug ? (
        <ConfiguratorIframe
          configuratorSlug={configuratorSlug}
          brandName={brand?.name || brandSlug}
        />
      ) : (
      <div className="container mx-auto px-6 flex flex-col lg:flex-row gap-8 lg:gap-12">
        {/* Left - Image */}
        <div className="lg:w-[65%]">
          <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-gray-200 h-[400px] lg:h-[700px] group">
            {allImages.length > 0 ? (
              <div
                className="absolute inset-0 flex items-center justify-center p-10"
                role="img"
                aria-label="Selected golf cart configuration preview"
              >
                <img
                  src={`${API_HOST}/uploads/products/${currentImage}`}
                  alt="Product preview"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-2xl text-gray-500">
                Select a product to see preview
              </div>
            )}
            {/* Sold Out overlay — only when a product IS selected and it's out of stock */}
            {allImages.length > 0 && selectedProduct?.stock === 0 && (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10">
                <span className="bg-red-600 text-white text-3xl font-bold px-10 py-4 rounded-lg rotate-[-15deg] shadow-lg tracking-widest">
                  SOLD OUT
                </span>
              </div>
            )}

            {allImages.length > 1 && (
              <>
                <button
                  onClick={goToPrev}
                  disabled={currentIndex === 0}
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-20 bg-white/80 backdrop-blur-sm rounded-full p-3 shadow-lg hover:bg-white hover:scale-110 transition-all disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100"
                  aria-label="Previous image"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  onClick={goToNext}
                  disabled={currentIndex === allImages.length - 1}
                  className="absolute right-4 top-1/2 -translate-y-1/2 z-20 bg-white/80 backdrop-blur-sm rounded-full p-3 shadow-lg hover:bg-white hover:scale-110 transition-all disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100"
                  aria-label="Next image"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}

            {allImages.length > 1 && (
              <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex gap-2 z-10">
                {allImages.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentIndex(idx)}
                    className={`w-2 h-2 rounded-full transition-all ${idx === currentIndex ? "bg-black w-8" : "bg-black/50 hover:bg-black/80"
                      }`}
                    aria-label={`Go to image ${idx + 1}`}
                  />
                ))}
              </div>
            )}

            <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-start z-10">
              <span className="bg-[#f9c821] text-black px-5 py-3 rounded-full text-xs font-extrabold tracking-wider shadow-md uppercase">
                Premium Series
              </span>
              {!hasOutOfStockItem && (
                <div className="flex gap-2">
                  <button
                    onClick={handleSaveBuild}
                    className="bg-white/95 backdrop-blur-sm border border-gray-200 px-6 py-3 rounded-full shadow-xl text-xs font-bold tracking-wider flex items-center gap-2 hover:bg-[#f9c821] hover:text-black hover:border-[#f9c821] transition-all duration-300 transform hover:-translate-y-0.5"
                    aria-label="Save this build"
                  >
                    <Bookmark className="w-4 h-4" /> Save Build
                  </button>
                </div>
              )}
            </div>

            <div className="absolute bottom-8 left-8 text-black z-10">
              <p className="text-2xl lg:text-4xl font-bold tracking-tight mb-2">
                {selectedModel?.name || ""}
              </p>
              <p className="text-4xl lg:text-6xl font-serif tracking-tight">{totalPrice != 0 && totalPrice !== undefined && totalPrice !== null ? `$${totalPrice}` : ""}</p>
            </div>
          </div>
          {selectedProduct && (
            <div className="pt-10">
              <div className="rounded-2xl border border-gray-200 bg-white p-5 lg:p-6 shadow-sm space-y-4">
                {/* Product Name */}
                <div className="flex items-center gap-2">
                  <h2 className="text-lg lg:text-xl font-semibold text-gray-900">
                    Product Name
                  </h2>
                </div>

                {selectedProduct?.name ? (
                  <p
                    className="text-base lg:text-lg font-medium text-gray-800"
                    dangerouslySetInnerHTML={{ __html: selectedProduct.name }}
                  />
                ) : (
                  <p className="text-sm text-gray-500">
                    No product name available.
                  </p>
                )}

                <div className="h-px w-full bg-gray-100 my-4" />

                {/* Product Description */}
                <div className="flex items-center gap-2">
                  <h2 className="text-lg lg:text-xl font-semibold text-gray-900">
                    Product Description
                  </h2>
                </div>

                {selectedProduct?.description ? (
                  <p
                    className="text-sm lg:text-base text-gray-600 leading-relaxed"
                    dangerouslySetInnerHTML={{
                      __html: selectedProduct.description,
                    }}
                  />
                ) : (
                  <p className="text-sm text-gray-500">
                    No product description available.
                  </p>
                )}
              </div>
            </div>
          )}


        </div>

        {/* Right - Options */}
        <div className="lg:w-[35%]">
          <div className="sticky top-32">
            <h2 className="text-xs font-bold text-[#f9c821] mb-6 tracking-[0.2em] uppercase border-b border-gray-300 pb-4">
              Select Your Model
            </h2>
            <div className="flex flex-wrap gap-3 mb-12">
              {brand?.models?.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setSelectedModel(m)}
                  disabled={loading}
                  className={`text-sm font-bold px-4 py-2 rounded-lg transition-all border ${selectedModel?.id === m.id
                    ? "bg-[#f9c821] text-amber-800 border-[#f9c821] shadow-lg shadow-[#f9c821]/20"
                    : "bg-gray-100 text-gray-700 border-gray-300 hover:bg-gray-200"
                    } ${loading ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  {m.name}
                </button>
              )) || (
                  <div className="flex gap-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-9 w-24 bg-gray-200 rounded-lg animate-pulse"></div>
                    ))}
                  </div>
                )}
            </div>

            {loading ? (
              <SkeletonLoader />
            ) : Object.keys(groupedProducts).length === 0 ? (
              <p className="text-center text-gray-500 py-12">Select a model to see customization options</p>
            ) : (
              <div className="space-y-4">
                {Object.entries(groupedProducts).map(([categoryName, products], index) => (
                  <motion.div
                    key={categoryName}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 * index }}
                    className="rounded-xl overflow-hidden border border-gray-300 bg-white shadow-md"
                  >
                    <button
                      onClick={() =>
                        setOpenSection(openSection === categoryName ? null : categoryName)
                      }
                      className={`w-full flex justify-between items-center px-6 py-5 transition-all hover:bg-gray-50 ${openSection === categoryName ? "bg-gray-50" : ""
                        }`}
                    >
                      <span className="text-xs font-bold uppercase tracking-widest text-gray-700">
                        {categoryName}
                      </span>
                      {openSection === categoryName ? (
                        <Minus className="w-4 h-4 text-[#f9c821]" />
                      ) : (
                        <Plus className="w-4 h-4 text-gray-500" />
                      )}
                    </button>

                    <AnimatePresence>
                      {openSection === categoryName && (
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: "auto" }}
                          exit={{ height: 0 }}
                          className="overflow-hidden bg-gray-50"
                        >
                          <div className="p-6 space-y-3">
                            {products.map((product) => {
                              const active = isSelected(categoryName, product);
                              const isOutOfStock = product.stock === 0;

                              return (
                                <div
                                  key={product.id}
                                  onClick={() => handleSelect(categoryName, product)}
                                  className={`flex items-center justify-between p-4 rounded-lg transition-all border ${isOutOfStock
                                    ? active
                                      ? "bg-red-50 border-red-400 cursor-pointer"
                                      : "bg-gray-100 border-gray-200 cursor-pointer opacity-80"
                                    : active
                                      ? "bg-[#f9c821]/10 border-[#f9c821] text-[#f9c821] cursor-pointer"
                                      : "bg-white border-gray-200 hover:bg-gray-100 cursor-pointer"
                                    }`}
                                >
                                  <div>
                                    <span className="text-base text-black font-medium">{product.name}</span>
                                    {product.color && (
                                      <span className="block text-xs text-gray-500">
                                        {product.color}
                                      </span>
                                    )}
                                    {isOutOfStock && (
                                      <span className="block text-xs text-red-600">Out of stock</span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-3 text-base text-black">
                                    <span className="text-sm font-bold">
                                      ${product.price.toFixed(2)}
                                    </span>
                                    {active && !isOutOfStock && (
                                      <button
                                        onClick={(e) => handleSaveBuild(e, product)}
                                        className="bg-[#f9c821] text-black text-xs font-bold px-3 py-1.5 rounded hover:bg-yellow-500 transition-colors shadow-sm ml-2"
                                      >
                                        Save Build
                                      </button>
                                    )}
                                    {/* {active && !isOutOfStock && <ArrowRight className="w-5 h-5 text-[#e7b203]" />} */}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      )}
    </div>
  );
}