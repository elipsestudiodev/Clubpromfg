"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import api, { formDataApi } from "@/lib/api";
import LoadingSpinner from "@/components/LoadingSpinner/LoadingSpinner";
import { Upload, X, Image as ImageIcon } from "lucide-react";
import Image from "next/image";
import { Textarea } from "@/components/ui/textarea";
import { baseUrl } from "@/lib/const";

export default function ProductDetails() {
  const router = useRouter();
  const { id } = useParams();

  const [product, setProduct] = useState(null);
  const [editedProduct, setEditedProduct] = useState(null);
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [productTypes, setProductTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  // Multi-Color Variants state on Edit page
  const PRESET_COLORS = [
    { name: "Black", hex: "#18181A", code: "BLK" },
    { name: "Beige", hex: "#D4C4A8", code: "BEI" },
    { name: "Burberry", hex: "#2E3B4E", code: "BUR" },
    { name: "Midnight", hex: "#22262B", code: "MID" },
    { name: "Rift", hex: "#4C5148", code: "RFT" },
    { name: "Strata", hex: "#5C5447", code: "STR" },
    { name: "Tan", hex: "#C9B28A", code: "TAN" },
    { name: "Navy", hex: "#1E2E4A", code: "NVY" },
    { name: "Green", hex: "#254A33", code: "GRN" },
    { name: "White", hex: "#F5F5F5", code: "WHT" },
    { name: "Gray", hex: "#7D828A", code: "GRY" },
    { name: "Red", hex: "#9B2C2C", code: "RED" },
  ];
  const [existingColorVariants, setExistingColorVariants] = useState([]);
  const [newColorVariants, setNewColorVariants] = useState([]);
  const [customColorInput, setCustomColorInput] = useState("");
  const [savingVariants, setSavingVariants] = useState(false);

  const togglePresetVariantColor = (preset) => {
    setNewColorVariants((prev) => {
      const exists = prev.some((v) => v.color.toLowerCase() === preset.name.toLowerCase());
      if (exists) {
        return prev.filter((v) => v.color.toLowerCase() !== preset.name.toLowerCase());
      }
      const existingMatch = existingColorVariants.find(
        (ev) => (ev.color || "").toLowerCase() === preset.name.toLowerCase()
      );
      const baseSku = (editedProduct?.sku || product?.sku || "").trim();
      return [
        ...prev,
        {
          color: preset.name,
          hex: preset.hex,
          sku: existingMatch?.sku || (baseSku ? `${baseSku}-${preset.code}` : ""),
          stock: existingMatch?.stock ?? editedProduct?.stock ?? 0,
          regularPrice: existingMatch?.regularPrice ?? editedProduct?.regularPrice ?? "",
          mtoAlways: existingMatch ? Boolean(existingMatch.mtoAlways) : Boolean(editedProduct?.mtoAlways),
        },
      ];
    });
  };

  const addCustomVariantColor = () => {
    const clean = customColorInput.trim();
    if (!clean) return;
    if (newColorVariants.some((v) => v.color.toLowerCase() === clean.toLowerCase())) {
      toast.warning(`Color "${clean}" is already in the list`);
      return;
    }
    const baseSku = (editedProduct?.sku || product?.sku || "").trim();
    const code = clean.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) || "CLR";
    setNewColorVariants((prev) => [
      ...prev,
      {
        color: clean,
        hex: "#9CA3AF",
        sku: baseSku ? `${baseSku}-${code}` : "",
        stock: editedProduct?.stock ?? 0,
        regularPrice: editedProduct?.regularPrice ?? "",
        mtoAlways: Boolean(editedProduct?.mtoAlways),
      },
    ]);
    setCustomColorInput("");
  };

  const updateNewVariantField = (idx, key, val) => {
    setNewColorVariants((prev) =>
      prev.map((v, i) => (i === idx ? { ...v, [key]: val } : v))
    );
  };

  const handleSaveColorVariants = async () => {
    if (newColorVariants.length === 0) {
      toast.error("Please select at least one color variant to add or update");
      return;
    }
    setSavingVariants(true);
    try {
      const res = await api.post(`/product/${id}/color-variants`, {
        colorVariants: newColorVariants,
      });
      toast.success(res.data?.message || "Color variants saved");
      if (Array.isArray(res.data?.colorVariants)) {
        setExistingColorVariants(res.data.colorVariants);
      }
      setNewColorVariants([]);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save color variants");
    } finally {
      setSavingVariants(false);
    }
  };

  // Image preview state
  const [mainImage, setMainImage] = useState("");
  const [imagePreviews, setImagePreviews] = useState({
    imageOne: null,
    imageTwo: null,
    imageThree: null,
    imageFour: null,
  });
  const [imageFiles, setImageFiles] = useState({
    imageOne: null,
    imageTwo: null,
    imageThree: null,
    imageFour: null,
  });

  useEffect(() => {
    const fetchData = async () => {
      if (!id) return;

      try {
        const [productRes, brandsRes, modelsRes, typesRes] = await Promise.all([
          api.get(`/product/${id}`),
          api.get("/all-brands"),
          api.get("/all-models"),
          api.get("/all-product-types"),
        ]);

        const prod = productRes.data;
        setProduct(prod);
        setEditedProduct({ ...prod });
        setExistingColorVariants(Array.isArray(prod.colorVariants) ? prod.colorVariants : []);

        // Set initial main image
        if (prod.imageOne) {
          setMainImage(prod.imageOne);
        } else if (prod.imageTwo) {
          setMainImage(prod.imageTwo);
        } else if (prod.imageThree) {
          setMainImage(prod.imageThree);
        } else if (prod.imageFour) {
          setMainImage(prod.imageFour);
        }

        // Set initial previews from URLs
        setImagePreviews({
          imageOne: prod.imageOne || null,
          imageTwo: prod.imageTwo || null,
          imageThree: prod.imageThree || null,
          imageFour: prod.imageFour || null,
        });

        setBrands(brandsRes.data);
        setModels(modelsRes.data);
        setProductTypes(typesRes.data);
      } catch (error) {
        toast.error("Failed to load product data");
        router.push("/admin/products/list");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id, router]);

  const fetchModelsForBrand = async (brandId) => {
    if (!brandId) {
      setModels([]);
      return;
    }
    try {
      const res = await api.get(`/models?brandId=${brandId}`);
      setModels(res.data);
    } catch (error) {
      toast.error("Failed to load models");
    }
  };

  const handleFieldChange = (field, value) => {
    let processedValue = value;

    // Fields that should be parsed as float / decimal
    if (
      [
        "regularPrice",
        "salePrice",
        "weightLb",
        "lengthIn",
        "widthIn",
        "heightIn",
        "moqDiscountPercent",
        "mtoPrice",
      ].includes(field)
    ) {
      processedValue = value === "" ? null : parseFloat(value);
      if (isNaN(processedValue)) processedValue = null;
    }
    // Integer fields
    else if (["stock", "brandId", "modelId", "typeId", "moqQuantity", "maxLogos", "mtoThreshold", "mtoLeadTimeWeeks", "mtoMoqQuantity"].includes(field)) {
      processedValue = value === "" ? null : parseInt(value, 10);
      if (isNaN(processedValue)) processedValue = null;

      if (field === "brandId") {
        fetchModelsForBrand(processedValue);
        setEditedProduct((prev) => ({ ...prev, modelId: null }));
      }
    }
    // Boolean fields
    else if (["moqEnabled", "logoEligible", "mtoEnabled", "mtoAlways"].includes(field)) {
      processedValue = Boolean(value);
    }
    // All other fields → string
    else {
      processedValue = value;
    }

    setEditedProduct((prev) => ({ ...prev, [field]: processedValue }));
    setHasChanges(true);
  };

  const handleImageChange = (field, file) => {
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreviews((prev) => ({ ...prev, [field]: reader.result }));

      setMainImage(reader.result); // Show new image as main
    };
    reader.readAsDataURL(file);

    setImageFiles((prev) => ({ ...prev, [field]: file }));
    setHasChanges(true);
  };

  const removeImage = (field) => {
    setImagePreviews((prev) => ({ ...prev, [field]: null }));
    setImageFiles((prev) => ({ ...prev, [field]: null }));
    setEditedProduct((prev) => ({ ...prev, [field]: null }));

    // Update main image to next available
    const remaining = Object.entries(imagePreviews)
      .filter(([k, v]) => k !== field && v)
      .map(([_, v]) => v);

    if (remaining.length > 0) {
      setMainImage(remaining[0]);
    } else {
      setMainImage("");
    }

    setHasChanges(true);
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);

    try {
      const updates = {};
      const fields = [
        "name",
        "sku",
        "stock",
        "regularPrice",
        "salePrice",
        "moqEnabled",
        "moqQuantity",
        "moqDiscountPercent",
        "moqPricingMode",
        "mtoEnabled",
        "mtoAlways",
        "mtoThreshold",
        "mtoLeadTimeWeeks",
        "mtoMoqQuantity",
        "mtoPrice",
        "logoEligible",
        "maxLogos",
        "color",
        "brandId",
        "modelId",
        "typeId",
        "weightLb", // ← added
        "lengthIn", // ← added
        "widthIn", // ← added
        "heightIn", // ← added
        "description",
        "seoTitle",
        "seoDescription",
        "seoKeywords",
        "slug",
        "imgAltOne",
        "imgAltTwo",
        "imgAltThree",
        "imgAltFour",
      ];

      fields.forEach((field) => {
        if (editedProduct[field] !== product[field]) {
          updates[field] = editedProduct[field];
        }
      });

      // Handle image uploads (assuming your API supports multipart/form-data)
      const formData = new FormData();

      Object.keys(imageFiles).forEach((key) => {
        if (imageFiles[key]) {
          formData.append(key, imageFiles[key]);
        } else if (imagePreviews[key] === null && product[key]) {
          // If image was removed
          formData.append(`remove_${key}`, "true");
        }
      });

      // Append other fields
      Object.keys(updates).forEach((key) => {
        formData.append(key, updates[key]);
      });

      // Validation
      if (
        updates.regularPrice !== undefined &&
        (updates.regularPrice === null || updates.regularPrice < 0)
      ) {
        throw new Error("Regular price must be a positive number");
      }
      if (
        updates.salePrice !== undefined &&
        updates.salePrice !== null &&
        updates.salePrice < 0
      ) {
        throw new Error("Sale price must be a positive number");
      }
      if (updates.stock !== undefined && updates.stock < 0) {
        throw new Error("Stock cannot be negative");
      }
      if (editedProduct.brandId == null) {
        throw new Error("Brand is required");
      }
      if (editedProduct.modelId == null) {
        throw new Error("Model is required");
      }
      if (editedProduct.typeId == null) {
        throw new Error("Product type is required");
      }
      if (editedProduct.weightLb !== undefined && editedProduct.weightLb < 0) {
        throw new Error("Weight cannot be negative");
      }
      if (editedProduct.lengthIn !== undefined && editedProduct.lengthIn <= 0) {
        throw new Error("Length should be greater than 0");
      }
      // Only send if there are changes
      if (
        Object.keys(updates).length > 0 ||
        Object.values(imageFiles).some((f) => f) ||
        Object.values(imagePreviews).some(
          (v, i) => v === null && product[Object.keys(imagePreviews)[i]],
        )
      ) {
        await formDataApi.put(`/product/${id}`, formData);
      }

      toast.success("Product updated successfully");
      setHasChanges(false);
      router.push("/admin/products/list");
    } catch (error) {
      toast.error(error.message || "Failed to update product");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    if (hasChanges) {
      setShowCancelConfirm(true);
    } else {
      router.push("/admin/products/list");
    }
  };

  const confirmCancel = () => {
    setShowCancelConfirm(false);
    router.push("/admin/products/list");
  };

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!product) {
    return <div className="text-center py-8">Product not found</div>;
  }

  return (
    <div className="space-y-8 p-6 max-w-6xl mx-auto">
      <h2 className="text-3xl font-bold">Edit Product: {product.name}</h2>

      {/* Product Details Form */}
      <Card className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Name */}
          <div className="md:col-span-2">
            <Label htmlFor="name">Product Name</Label>
            <Input
              id="name"
              value={editedProduct.name || ""}
              onChange={(e) => handleFieldChange("name", e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          {/* SKU */}
          <div className="md:col-span-2">
            <Label htmlFor="sku">SKU</Label>
            <Input
              id="sku"
              value={editedProduct.sku || ""}
              onChange={(e) => handleFieldChange("sku", e.target.value)}
              disabled={isSubmitting}
              placeholder="e.g. jamtee-lgheather-navy-xxl-665871194038"
            />
          </div>

          {/* Brand */}
          <div>
            <Label htmlFor="brandId">Brand</Label>
            <Select
              value={editedProduct.brandId?.toString() || ""}
              onValueChange={(value) => handleFieldChange("brandId", value)}
              disabled={isSubmitting}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select brand" />
              </SelectTrigger>
              <SelectContent>
                {brands.map((brand) => (
                  <SelectItem key={brand.id} value={brand.id.toString()}>
                    {brand.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Model */}
          <div>
            <Label htmlFor="modelId">Model</Label>
            <Select
              value={editedProduct.modelId?.toString() || ""}
              onValueChange={(value) => handleFieldChange("modelId", value)}
              disabled={!editedProduct.brandId || isSubmitting}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select model" />
              </SelectTrigger>
              <SelectContent>
                {models
                  .filter((m) => m.brandId === editedProduct.brandId)
                  .map((model) => (
                    <SelectItem key={model.id} value={model.id.toString()}>
                      {model.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          {/* Product Type */}
          <div>
            <Label htmlFor="typeId">Product Type</Label>
            <Select
              value={editedProduct.typeId?.toString() || ""}
              onValueChange={(value) => handleFieldChange("typeId", value)}
              disabled={isSubmitting}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {productTypes.map((type) => (
                  <SelectItem key={type.id} value={type.id.toString()}>
                    {type.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Color */}
          <div>
            <Label htmlFor="color">Color (Optional - for Enclosures)</Label>
            <Input
              id="color"
              value={editedProduct.color || ""}
              onChange={(e) => handleFieldChange("color", e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          {/* Prices & Stock */}
          <div>
            <Label htmlFor="regularPrice">Regular Price ($)</Label>
            <Input
              id="regularPrice"
              type="number"
              step="0.01"
              min="0"
              value={editedProduct.regularPrice ?? ""}
              onChange={(e) =>
                handleFieldChange("regularPrice", e.target.value)
              }
              disabled={isSubmitting}
            />
          </div>

          <div>
            <Label htmlFor="salePrice">Sale Price ($)</Label>
            <Input
              id="salePrice"
              type="number"
              step="0.01"
              min="0"
              value={editedProduct.salePrice ?? ""}
              onChange={(e) => handleFieldChange("salePrice", e.target.value)}
              placeholder="Leave empty if no sale"
              disabled={isSubmitting}
            />
          </div>

          <div>
            <Label htmlFor="stock">Stock Quantity</Label>
            <Input
              id="stock"
              type="number"
              min="0"
              value={editedProduct.stock ?? ""}
              onChange={(e) => handleFieldChange("stock", e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          {/* Wholesale MOQ & Bulk Discount Settings */}
          <div className="md:col-span-2 rounded-lg border border-amber-200 bg-amber-50/50 dark:bg-amber-950/20 dark:border-amber-800/40 p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-foreground">
                  Wholesale MOQ &amp; Bulk Discount (Per Color / SKU)
                </h4>
                <p className="text-xs text-muted-foreground">
                  Qty 1 at regular price; quantities 2–{(Math.max(2, Number(editedProduct.moqQuantity) || 6)) - 1} disabled; Qty {Math.max(2, Number(editedProduct.moqQuantity) || 6)}+ unlocks the wholesale discount for this color.
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={Boolean(editedProduct.moqEnabled)}
                  onChange={(e) => handleFieldChange("moqEnabled", e.target.checked)}
                  disabled={isSubmitting}
                  className="h-4 w-4 rounded border-gray-300 accent-amber-500 cursor-pointer"
                />
                Enable MOQ
              </label>
            </div>

            {Boolean(editedProduct.moqEnabled) && (
              <div className="space-y-3 pt-2 border-t border-amber-200/70 dark:border-amber-800/40">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
                  <div className="sm:col-span-2 lg:col-span-6 min-w-0 space-y-1.5">
                    <Label htmlFor="moqPricingMode">Pricing Mode</Label>
                    <Select
                      value={editedProduct.moqPricingMode || "DISCOUNT"}
                      onValueChange={(val) => handleFieldChange("moqPricingMode", val)}
                      disabled={isSubmitting}
                    >
                      <SelectTrigger id="moqPricingMode" className="w-full min-w-0 bg-white dark:bg-background">
                        <SelectValue placeholder="Select pricing mode" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="DISCOUNT">
                          Cheaper at MOQ (Discount on 6+ pcs)
                        </SelectItem>
                        <SelectItem value="SURCHARGE">
                          Higher for Qty 1 (+Markup on 1 pc)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="lg:col-span-3 min-w-0 space-y-1.5">
                    <Label htmlFor="moqQuantity">Min Wholesale Qty (MOQ)</Label>
                    <Input
                      id="moqQuantity"
                      type="number"
                      min="2"
                      step="1"
                      className="w-full bg-white dark:bg-background"
                      value={editedProduct.moqQuantity ?? 6}
                      onChange={(e) => handleFieldChange("moqQuantity", e.target.value)}
                      disabled={isSubmitting}
                    />
                  </div>
                  <div className="lg:col-span-3 min-w-0 space-y-1.5">
                    <Label htmlFor="moqDiscountPercent">
                      {(editedProduct.moqPricingMode || "DISCOUNT") === "SURCHARGE"
                        ? "1-pc Markup (%)"
                        : "MOQ Discount (%)"}
                    </Label>
                    <Input
                      id="moqDiscountPercent"
                      type="number"
                      min="0"
                      max={(editedProduct.moqPricingMode || "DISCOUNT") === "SURCHARGE" ? "500" : "90"}
                      step="0.5"
                      className="w-full bg-white dark:bg-background"
                      value={editedProduct.moqDiscountPercent ?? 10}
                      onChange={(e) => handleFieldChange("moqDiscountPercent", e.target.value)}
                      disabled={isSubmitting}
                    />
                  </div>
                </div>
                {(() => {
                  const base = Number(editedProduct.salePrice) > 0 ? Number(editedProduct.salePrice) : Number(editedProduct.regularPrice) || 0;
                  const moq = Math.max(2, parseInt(editedProduct.moqQuantity, 10) || 6);
                  const isSurcharge = (editedProduct.moqPricingMode || "DISCOUNT") === "SURCHARGE";
                  const pct = Math.min(isSurcharge ? 500 : 90, Math.max(0, parseFloat(editedProduct.moqDiscountPercent ?? 10) || 0));
                  const singlePrice = isSurcharge ? (base * (1 + pct / 100)) : base;
                  const wholesalePrice = isSurcharge ? base : (base * (1 - pct / 100));
                  return (
                    <div className="text-xs bg-background/80 rounded-md p-2.5 border flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                      <span>
                        <strong>Qty 1:</strong> ${singlePrice.toFixed(2)} / ea
                        {isSurcharge && pct > 0 ? ` (+${pct}% single-unit)` : ""}
                      </span>
                      {moq > 2 && <span className="text-red-600"><strong>Qty 2–{moq - 1}:</strong> Not available</span>}
                      <span className="text-emerald-700 dark:text-emerald-400">
                        <strong>Qty {moq}+:</strong> ${wholesalePrice.toFixed(2)} / ea (
                        {isSurcharge ? "Wholesale base price" : `${pct}% OFF`} — same color only)
                      </span>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Custom User Logo / Embroidery Settings (Green Grass) */}
          <div className="md:col-span-2 rounded-lg border border-blue-200 bg-blue-50/50 dark:bg-blue-950/20 dark:border-blue-800/40 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-foreground">
                  Custom User Logo / Embroidery (Green Grass)
                </h4>
                <p className="text-xs text-muted-foreground">
                  Enable for decorated items (e.g., Bag Covers = 1 logo, Soft Coolers = 2+ logos). Keep disabled for standard enclosures.
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={Boolean(editedProduct.logoEligible)}
                  onChange={(e) => handleFieldChange("logoEligible", e.target.checked)}
                  disabled={isSubmitting}
                  className="h-4 w-4 rounded border-gray-300 accent-blue-600 cursor-pointer"
                />
                Allow Custom Logos
              </label>
            </div>
            {Boolean(editedProduct.logoEligible) && (
              <div className="pt-2 border-t border-blue-200/70 dark:border-blue-800/40 max-w-xs">
                <Label htmlFor="maxLogos">Maximum Logos Allowed per Item</Label>
                <Input
                  id="maxLogos"
                  type="number"
                  min="1"
                  max="10"
                  step="1"
                  value={editedProduct.maxLogos ?? 1}
                  onChange={(e) => handleFieldChange("maxLogos", e.target.value)}
                  disabled={isSubmitting}
                />
              </div>
            )}
          </div>

          {/* Made to Order (MTO) Settings */}
          <div className="md:col-span-2 rounded-lg border border-orange-200 bg-orange-50/50 dark:bg-orange-950/20 dark:border-orange-800/40 p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-foreground">
                  Made to Order (MTO) &amp; Inventory Threshold
                </h4>
                <p className="text-xs text-muted-foreground">
                  Toggle MTO symbol/fallback, set Always-MTO (qty 1–5 disabled), adjust per-product stock threshold, lead time, and custom MTO price.
                </p>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editedProduct.mtoEnabled || editedProduct.mtoAlways)}
                    onChange={(e) => handleFieldChange("mtoEnabled", e.target.checked)}
                    disabled={isSubmitting}
                    className="h-4 w-4 rounded border-gray-300 accent-orange-500 cursor-pointer"
                  />
                  Enable MTO
                </label>
                <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editedProduct.mtoAlways)}
                    onChange={(e) => {
                      handleFieldChange("mtoAlways", e.target.checked);
                      if (e.target.checked) handleFieldChange("mtoEnabled", true);
                    }}
                    disabled={isSubmitting}
                    className="h-4 w-4 rounded border-gray-300 accent-red-600 cursor-pointer"
                  />
                  Always MTO (Qty 1–5 Off)
                </label>
              </div>
            </div>

            {Boolean(editedProduct.mtoEnabled || editedProduct.mtoAlways) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-2 border-t border-orange-200/70 dark:border-orange-800/40">
                <div>
                  <Label htmlFor="mtoThreshold">MTO Stock Threshold</Label>
                  <Input
                    id="mtoThreshold"
                    type="number"
                    min="0"
                    step="1"
                    value={editedProduct.mtoThreshold ?? 0}
                    onChange={(e) => handleFieldChange("mtoThreshold", e.target.value)}
                    disabled={isSubmitting}
                  />
                </div>
                <div>
                  <Label htmlFor="mtoMoqQuantity">MTO Minimum Qty</Label>
                  <Input
                    id="mtoMoqQuantity"
                    type="number"
                    min="2"
                    step="1"
                    value={editedProduct.mtoMoqQuantity ?? 6}
                    onChange={(e) => handleFieldChange("mtoMoqQuantity", e.target.value)}
                    disabled={isSubmitting}
                  />
                </div>
                <div>
                  <Label htmlFor="mtoLeadTimeWeeks">Lead Time (Weeks)</Label>
                  <Input
                    id="mtoLeadTimeWeeks"
                    type="number"
                    min="1"
                    step="1"
                    value={editedProduct.mtoLeadTimeWeeks ?? 4}
                    onChange={(e) => handleFieldChange("mtoLeadTimeWeeks", e.target.value)}
                    disabled={isSubmitting}
                  />
                </div>
                <div>
                  <Label htmlFor="mtoPrice">Custom MTO Price ($)</Label>
                  <Input
                    id="mtoPrice"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Optional"
                    value={editedProduct.mtoPrice ?? ""}
                    onChange={(e) => handleFieldChange("mtoPrice", e.target.value)}
                    disabled={isSubmitting}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Multi-Color Variants Management (Existing + Add/Update) */}
          <div className="md:col-span-2 rounded-lg border border-purple-200 bg-purple-50/40 dark:bg-purple-950/20 dark:border-purple-800/40 p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-foreground">
                  Color &amp; Multi-Color Variants (Configurator, QuickShop &amp; Fishbowl)
                </h4>
                <p className="text-xs text-muted-foreground">
                  Edit this variant&apos;s color, switch between existing color variants, or add/update multiple color SKUs at once.
                </p>
              </div>
              <div className="w-full sm:w-52">
                <Input
                  placeholder="Current variant color (e.g. Black)"
                  value={editedProduct.color || ""}
                  onChange={(e) => handleFieldChange("color", e.target.value)}
                  disabled={isSubmitting}
                  className="h-8 text-xs bg-white"
                />
              </div>
            </div>

            {existingColorVariants.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-purple-900 dark:text-purple-200">
                  Existing Color Variants ({existingColorVariants.length}):
                </p>
                <div className="flex flex-wrap gap-2">
                  {existingColorVariants.map((ev) => {
                    const isCurrent = Number(ev.id) === Number(id);
                    const preset = PRESET_COLORS.find(
                      (p) => p.name.toLowerCase() === (ev.color || "").toLowerCase()
                    );
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => {
                          if (!isCurrent) router.push(`/admin/products/${ev.id}`);
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition ${
                          isCurrent
                            ? "bg-purple-600 text-white border-purple-600 cursor-default"
                            : "bg-white text-gray-800 border-gray-300 hover:border-purple-500 cursor-pointer"
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: preset?.hex || "#9CA3AF" }}
                        />
                        <span>{ev.color || "Default"}</span>
                        <span className="opacity-75 text-[10px]">
                          (Stock: {ev.stock}{ev.mtoAlways ? " • MTO" : ""})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-2.5 pt-2 border-t border-purple-200/70">
              <p className="text-xs font-semibold text-foreground">
                Add or Update Multiple Color Variants:
              </p>
              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map((preset) => {
                  const selected = newColorVariants.some(
                    (v) => v.color.toLowerCase() === preset.name.toLowerCase()
                  );
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => togglePresetVariantColor(preset)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                        selected
                          ? "bg-purple-600 text-white border-purple-600 shadow-xs"
                          : "bg-white text-gray-700 border-gray-300 hover:border-purple-400"
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: preset.hex }}
                      />
                      {preset.name}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2 max-w-sm">
                <Input
                  placeholder="Add custom color (e.g. Forest Camo)"
                  value={customColorInput}
                  onChange={(e) => setCustomColorInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomVariantColor();
                    }
                  }}
                />
                <Button type="button" variant="outline" onClick={addCustomVariantColor}>
                  Add
                </Button>
              </div>

              {newColorVariants.length > 0 && (
                <div className="space-y-2 pt-2">
                  {newColorVariants.map((v, idx) => (
                    <div
                      key={v.color}
                      className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center bg-white dark:bg-gray-900 p-2.5 rounded-md border text-xs"
                    >
                      <div className="flex items-center gap-2 font-semibold">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: v.hex || "#9CA3AF" }}
                        />
                        <span className="truncate">{v.color}</span>
                      </div>
                      <Input
                        placeholder="SKU / Fishbowl Part #"
                        value={v.sku}
                        onChange={(e) => updateNewVariantField(idx, "sku", e.target.value)}
                        className="h-8 text-xs"
                      />
                      <Input
                        type="number"
                        min="0"
                        placeholder="Stock"
                        value={v.stock}
                        onChange={(e) => updateNewVariantField(idx, "stock", e.target.value)}
                        className="h-8 text-xs"
                      />
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Price ($)"
                        value={v.regularPrice}
                        onChange={(e) => updateNewVariantField(idx, "regularPrice", e.target.value)}
                        className="h-8 text-xs"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 cursor-pointer text-[11px]">
                          <input
                            type="checkbox"
                            checked={Boolean(v.mtoAlways)}
                            onChange={(e) => updateNewVariantField(idx, "mtoAlways", e.target.checked)}
                            className="h-3.5 w-3.5 accent-orange-500"
                          />
                          Always MTO
                        </label>
                        <button
                          type="button"
                          onClick={() => setNewColorVariants((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-red-500 hover:text-red-700 p-1"
                          title="Remove"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="flex justify-end pt-1">
                    <Button
                      type="button"
                      onClick={handleSaveColorVariants}
                      disabled={savingVariants}
                      className="bg-purple-600 hover:bg-purple-700 text-white"
                    >
                      {savingVariants
                        ? "Saving Variants..."
                        : `Save ${newColorVariants.length} Color Variant(s)`}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="md:col-span-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              rows={5}
              value={editedProduct.description || ""}
              onChange={(e) => handleFieldChange("description", e.target.value)}
              disabled={isSubmitting}
              placeholder="Enter product description, features, specifications..."
            />
          </div>
          <div>
            <Label htmlFor="weightLb" className="text-sm">
              Weight (lb)
            </Label>
            <Input
              id="weightLb"
              type="number"
              step="0.01"
              min="0"
              value={editedProduct.weightLb ?? ""}
              onChange={(e) => handleFieldChange("weightLb", e.target.value)}
              disabled={isSubmitting}
              placeholder="e.g. 4.75"
            />
          </div>
          <div>
            <Label htmlFor="lengthIn" className="text-sm">
              Length (in)
            </Label>
            <Input
              id="lengthIn"
              type="number"
              step="0.01"
              min="0"
              value={editedProduct.lengthIn ?? ""}
              onChange={(e) => handleFieldChange("lengthIn", e.target.value)}
              disabled={isSubmitting}
              placeholder="e.g. 12.50"
            />
          </div>
          <div>
            <Label htmlFor="widthIn" className="text-sm">
              Width (in)
            </Label>
            <Input
              id="widthIn"
              type="number"
              step="0.01"
              min="0"
              value={editedProduct.widthIn ?? ""}
              onChange={(e) => handleFieldChange("widthIn", e.target.value)}
              disabled={isSubmitting}
              placeholder="e.g. 8.25"
            />
          </div>
          <div>
            <Label htmlFor="heightIn" className="text-sm">
              Height (in)
            </Label>
            <Input
              id="heightIn"
              type="number"
              step="0.01"
              min="0"
              value={editedProduct.heightIn ?? ""}
              onChange={(e) => handleFieldChange("heightIn", e.target.value)}
              disabled={isSubmitting}
              placeholder="e.g. 3.00"
            />
          </div>
        </div>

        {/* SEO Settings */}
        <div className="mt-8 pt-6 border-t">
          <h3 className="text-xl font-bold mb-4">SEO Settings</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <Label htmlFor="slug">URL Slug</Label>
              <Input
                id="slug"
                value={editedProduct.slug || ""}
                onChange={(e) => handleFieldChange("slug", e.target.value)}
                disabled={isSubmitting}
                placeholder="product-url-slug"
              />
            </div>
            <div>
              <Label htmlFor="seoTitle">Meta Title</Label>
              <Input
                id="seoTitle"
                value={editedProduct.seoTitle || ""}
                onChange={(e) => handleFieldChange("seoTitle", e.target.value)}
                disabled={isSubmitting}
                placeholder="SEO Title"
              />
            </div>
            <div>
              <Label htmlFor="seoKeywords">Meta Keywords</Label>
              <Input
                id="seoKeywords"
                value={editedProduct.seoKeywords || ""}
                onChange={(e) => handleFieldChange("seoKeywords", e.target.value)}
                disabled={isSubmitting}
                placeholder="keyword1, keyword2"
              />
            </div>
            <div className="md:col-span-2">
              <Label htmlFor="seoDescription">Meta Description</Label>
              <Textarea
                id="seoDescription"
                rows={3}
                value={editedProduct.seoDescription || ""}
                onChange={(e) => handleFieldChange("seoDescription", e.target.value)}
                disabled={isSubmitting}
                placeholder="SEO Description"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Image Preview Section */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4">Product Images</h3>

        {/* Main Image */}
        <div className="relative aspect-video bg-gray-100 rounded-lg overflow-hidden mb-6 border-2 border-dashed border-gray-300">
          {mainImage.startsWith("data:") ? (
            <Image
              src={mainImage}
              alt="Main product"
              fill
              className="object-cover"
            />
          ) : mainImage ? (
            <Image
              src={`https://api.clubpromfg.com/uploads/products/${mainImage}`}
              alt="Main product"
              fill
              className="object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-gray-400">
              <ImageIcon className="w-16 h-16 mb-4" />
              <p>No image selected</p>
            </div>
          )}
        </div>

        {/* Thumbnails */}
        <div className="grid grid-cols-4 gap-4">
          {["imageOne", "imageTwo", "imageThree", "imageFour"].map((field) => {
            const previewSrc = imagePreviews[field]?.startsWith("data:")
              ? imagePreviews[field]
              : `https://api.clubpromfg.com/uploads/products/${imagePreviews[field]}`;

            return (
              <div key={field} className="relative group">
                <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden border-2 border-dashed border-gray-300">
                  {imagePreviews[field] ? (
                    <>
                      <Image
                        src={previewSrc}
                        alt={`Preview ${field}`}
                        fill
                        className="object-cover cursor-pointer hover:opacity-80 transition"
                        onClick={() => setMainImage(imagePreviews[field])}
                      />
                      <button
                        onClick={() => removeImage(field)}
                        className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition"
                        disabled={isSubmitting}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <label className="flex flex-col items-center justify-center h-full cursor-pointer hover:bg-gray-50">
                      <Upload className="w-8 h-8 text-gray-400 mb-2" />
                      <span className="text-xs text-gray-500">Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleImageChange(field, e.target.files[0])
                        }
                        disabled={isSubmitting}
                      />
                    </label>
                  )}
                </div>
                {imagePreviews[field] && (
                  <div className="mt-2 text-xs">
                    <Label className="text-[10px] uppercase text-gray-400">Alt Text</Label>
                    <Input
                      placeholder="Image description"
                      value={editedProduct[`imgAlt${field.replace('image', '')}`] || ""}
                      onChange={(e) => handleFieldChange(`imgAlt${field.replace('image', '')}`, e.target.value)}
                      className="h-7 text-xs px-2"
                      disabled={isSubmitting}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end space-x-4 mt-10">
          <Button
            variant="outline"
            onClick={handleCancel}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!hasChanges || isSubmitting}>
            {isSubmitting ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </Card>

      {/* Cancel Confirmation */}
      <Dialog open={showCancelConfirm} onOpenChange={setShowCancelConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Unsaved Changes</DialogTitle>
          </DialogHeader>
          <p>You have unsaved changes. Are you sure you want to leave?</p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowCancelConfirm(false)}
            >
              Stay
            </Button>
            <Button onClick={confirmCancel}>Leave</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
