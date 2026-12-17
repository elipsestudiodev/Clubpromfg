"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import api, { formDataApi } from "@/lib/api";
import { X, Upload, Image as ImageIcon, Sparkles, Zap, Loader2 } from "lucide-react";

// Updated schema to include images (files)
const productSchema = z.object({
  name: z.string().min(1, "Product name is required").trim(),
  sku: z.string().optional().nullable(),
  regularPrice: z.coerce.number().min(0.01, "Regular price must be greater than 0"),
  salePrice: z.coerce.number().min(0).optional(),
  stock: z.coerce.number().int().min(0).optional(),
  moqEnabled: z.boolean().optional().default(false),
  moqQuantity: z.coerce.number().int().min(2).optional().default(6),
  moqDiscountPercent: z.coerce.number().min(0).max(500).optional().default(10),
  moqPricingMode: z.enum(["DISCOUNT", "SURCHARGE"]).optional().default("DISCOUNT"),
  mtoEnabled: z.boolean().optional().default(false),
  mtoAlways: z.boolean().optional().default(false),
  mtoThreshold: z.coerce.number().int().min(0).optional().default(0),
  mtoLeadTimeWeeks: z.coerce.number().int().min(1).optional().default(4),
  mtoMoqQuantity: z.coerce.number().int().min(2).optional().default(6),
  mtoPrice: z.union([z.coerce.number().min(0), z.literal(""), z.null()]).optional(),
  logoEligible: z.boolean().optional().default(false),
  maxLogos: z.coerce.number().int().min(1).max(10).optional().default(1),
  brandId: z.string().min(1, "Brand is required"),
  modelId: z.string().min(1, "Model is required"),
  typeId: z.string().min(1, "Product type is required"),
  color: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  weightLb: z.coerce.number().min(0).optional(),
  lengthIn: z.coerce.number().min(0).optional(),
  widthIn: z.coerce.number().min(0).optional(),
  heightIn: z.coerce.number().min(0).optional(),
  seoTitle: z.string().max(255).optional().nullable(),
  seoDescription: z.string().optional().nullable(),
  seoKeywords: z.string().optional().nullable(),
  slug: z.string().min(1, "Slug is required").trim(),
  imgAltOne: z.string().optional().nullable(),
  imgAltTwo: z.string().optional().nullable(),
  imgAltThree: z.string().optional().nullable(),
  imgAltFour: z.string().optional().nullable(),
  images: z
    .array(z.instanceof(File))
    .max(4, "Maximum 4 images allowed")
    .optional()
    .refine((files) => files === undefined || files.length > 0, {
      message: "At least one image is recommended",
    }),
});

export default function AddProduct() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [productTypes, setProductTypes] = useState([]);
  const [loadingBrands, setLoadingBrands] = useState(true);
  const [loadingModels, setLoadingModels] = useState(false);
  const [loadingTypes, setLoadingTypes] = useState(true);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [fishbowlLookupSku, setFishbowlLookupSku] = useState("");
  const [isFetchingFishbowl, setIsFetchingFishbowl] = useState(false);
  const [fishbowlLocationInfo, setFishbowlLocationInfo] = useState(null);

  // Multi-Color Variants builder (synced with ClubPro 3D Configurator + Fishbowl)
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
  const [colorVariants, setColorVariants] = useState([]);
  const [customColorInput, setCustomColorInput] = useState("");

  const togglePresetColor = (preset) => {
    setColorVariants((prev) => {
      const exists = prev.some((v) => v.color.toLowerCase() === preset.name.toLowerCase());
      if (exists) {
        return prev.filter((v) => v.color.toLowerCase() !== preset.name.toLowerCase());
      }
      const baseSku = (form.getValues("sku") || "").trim();
      const basePrice = form.getValues("regularPrice") || "";
      const baseStock = form.getValues("stock") ?? 0;
      const baseMtoAlways = Boolean(form.getValues("mtoAlways"));
      return [
        ...prev,
        {
          color: preset.name,
          hex: preset.hex,
          sku: baseSku ? `${baseSku}-${preset.code}` : "",
          stock: baseStock,
          regularPrice: basePrice,
          mtoAlways: baseMtoAlways,
        },
      ];
    });
  };

  const addCustomColorVariant = () => {
    const clean = customColorInput.trim();
    if (!clean) return;
    if (colorVariants.some((v) => v.color.toLowerCase() === clean.toLowerCase())) {
      toast.warning(`Color "${clean}" is already added`);
      return;
    }
    const baseSku = (form.getValues("sku") || "").trim();
    const code = clean.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) || "CLR";
    setColorVariants((prev) => [
      ...prev,
      {
        color: clean,
        hex: "#9CA3AF",
        sku: baseSku ? `${baseSku}-${code}` : "",
        stock: form.getValues("stock") ?? 0,
        regularPrice: form.getValues("regularPrice") || "",
        mtoAlways: Boolean(form.getValues("mtoAlways")),
      },
    ]);
    setCustomColorInput("");
  };

  const updateColorVariantField = (idx, key, val) => {
    setColorVariants((prev) =>
      prev.map((v, i) => (i === idx ? { ...v, [key]: val } : v))
    );
  };

  const handleFishbowlLookup = async () => {
    const skuToFetch = fishbowlLookupSku.trim();
    if (!skuToFetch) {
      toast.error("Please enter a Fishbowl Part Number / SKU");
      return;
    }

    setIsFetchingFishbowl(true);
    try {
      const res = await api.get(`/products/fishbowl-lookup/${encodeURIComponent(skuToFetch)}`);
      if (res.data.success && res.data.data) {
        const d = res.data.data;

        // Auto-populate react-hook-form fields
        form.setValue("sku", d.sku, { shouldValidate: true });
        form.setValue("name", d.name || "", { shouldValidate: true });
        if (d.description) {
          form.setValue("description", d.description, { shouldValidate: true });
        }
        if (d.regularPrice !== undefined && d.regularPrice !== null) {
          form.setValue("regularPrice", d.regularPrice, { shouldValidate: true });
        }
        if (d.stock !== undefined && d.stock !== null) {
          form.setValue("stock", d.stock, { shouldValidate: true });
        }
        if (d.weightLb) form.setValue("weightLb", d.weightLb, { shouldValidate: true });
        if (d.lengthIn) form.setValue("lengthIn", d.lengthIn, { shouldValidate: true });
        if (d.widthIn) form.setValue("widthIn", d.widthIn, { shouldValidate: true });
        if (d.heightIn) form.setValue("heightIn", d.heightIn, { shouldValidate: true });

        // Auto-generate slug
        const generatedSlug = (d.name || d.sku)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");
        form.setValue("slug", generatedSlug, { shouldValidate: true });

        if (d.locations || d.primaryLocation) {
          setFishbowlLocationInfo({
            sku: d.sku,
            primaryLocation: d.primaryLocation || "NY",
            ny: d.locations?.ny ?? 0,
            dr: d.locations?.dr ?? 0,
            breakdown: d.locationBreakdown || [],
          });
        } else {
          setFishbowlLocationInfo(null);
        }

        const locSummary = d.locations
          ? ` — NY: ${d.locations.ny ?? 0}, DR: ${d.locations.dr ?? 0}`
          : "";

        if (res.data.alreadyExists) {
          toast.warning(
            `Product with SKU "${d.sku}" already exists in the dashboard (${res.data.existingProduct?.name}).`
          );
        } else {
          toast.success(
            `Product details imported from Fishbowl (Stock: ${d.stock}${locSummary}, Price: $${d.regularPrice}).`
          );
        }
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to fetch from Fishbowl";
      toast.error(msg);
    } finally {
      setIsFetchingFishbowl(false);
    }
  };

  const form = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: "",
      sku: "",
      regularPrice: "",
      salePrice: "",
      stock: "",
      moqEnabled: false,
      moqQuantity: 6,
      moqDiscountPercent: 10,
      moqPricingMode: "DISCOUNT",
      mtoEnabled: false,
      mtoAlways: false,
      mtoThreshold: 0,
      mtoLeadTimeWeeks: 4,
      mtoMoqQuantity: 6,
      mtoPrice: "",
      logoEligible: false,
      maxLogos: 1,
      brandId: "",
      modelId: "",
      typeId: "",
      color: "",
      images: [],
      lengthIn: "",
      widthIn: "",
      heightIn: "",
      weightLb: "",
      description: "",
      seoTitle: "",
      seoDescription: "",
      seoKeywords: "",
      slug: "",
      imgAltOne: "",
      imgAltTwo: "",
      imgAltThree: "",
      imgAltFour: "",
    },
  });

  const watchedName = form.watch("name");
  const watchedTypeId = form.watch("typeId");
  const watchedImages = form.watch("images");
  const watchedMoqEnabled = form.watch("moqEnabled");
  const watchedMoqQuantity = form.watch("moqQuantity");
  const watchedMoqDiscount = form.watch("moqDiscountPercent");
  const watchedMoqPricingMode = form.watch("moqPricingMode");
  const watchedMtoEnabled = form.watch("mtoEnabled");
  const watchedMtoAlways = form.watch("mtoAlways");
  const watchedLogoEligible = form.watch("logoEligible");
  const watchedRegularPrice = form.watch("regularPrice");
  const watchedSalePrice = form.watch("salePrice");

  // Auto-generate slug from name
  useEffect(() => {
    if (watchedName) {
      const slug = watchedName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      form.setValue("slug", slug, { shouldValidate: true });
    }
  }, [watchedName, form]);

  // Update image previews when files change
  useEffect(() => {
    if (!watchedImages || watchedImages.length === 0) {
      setImagePreviews([]);
      return;
    }

    const previews = watchedImages.map((file) => URL.createObjectURL(file));
    setImagePreviews(previews);

    // Cleanup old object URLs
    return () => previews.forEach((url) => URL.revokeObjectURL(url));
  }, [watchedImages]);

  // Fetch Brands
  useEffect(() => {
    const fetchBrands = async () => {
      try {
        const res = await api.get("/brands?limit=1000");
        setBrands(res.data.data || []);
      } catch (error) {
        toast.error("Failed to load brands");
      } finally {
        setLoadingBrands(false);
      }
    };
    fetchBrands();
  }, []);

  // Fetch Product Types
  useEffect(() => {
    const fetchTypes = async () => {
      try {
        const res = await api.get("/product-types?limit=100");
        setProductTypes(res.data.data || []);
      } catch (error) {
        toast.error("Failed to load product types");
      } finally {
        setLoadingTypes(false);
      }
    };
    fetchTypes();
  }, []);

  // Fetch Models when Brand changes
  const watchedBrandId = form.watch("brandId");
  useEffect(() => {
    if (!watchedBrandId) {
      setModels([]);
      form.setValue("modelId", "");
      return;
    }

    const fetchModels = async () => {
      setLoadingModels(true);
      try {
        const res = await api.get(`/brands/${watchedBrandId}`);
        setModels(res.data.models || res.data || []);
      } catch (error) {
        toast.error("Failed to load models for this brand");
        setModels([]);
      } finally {
        setLoadingModels(false);
      }
    };

    fetchModels();
  }, [watchedBrandId]);

  const onSubmit = async (data) => {
    setIsSubmitting(true);

    try {
      const formData = new FormData();

      // Append text fields
      formData.append("name", data.name.trim());
      if (data.sku) formData.append("sku", data.sku.trim());
      formData.append("regularPrice", parseFloat(data.regularPrice));
      if (data.salePrice) formData.append("salePrice", parseFloat(data.salePrice));
      formData.append("stock", data.stock ? parseInt(data.stock) : 0);
      formData.append("moqEnabled", data.moqEnabled ? "true" : "false");
      formData.append("moqQuantity", Math.max(2, parseInt(data.moqQuantity, 10) || 6));
      formData.append("moqPricingMode", data.moqPricingMode || "DISCOUNT");
      const maxMoqPct = data.moqPricingMode === "SURCHARGE" ? 500 : 90;
      formData.append("moqDiscountPercent", Math.min(maxMoqPct, Math.max(0, parseFloat(data.moqDiscountPercent ?? 10) || 0)));
      formData.append("mtoEnabled", data.mtoEnabled || data.mtoAlways ? "true" : "false");
      formData.append("mtoAlways", data.mtoAlways ? "true" : "false");
      formData.append("mtoThreshold", Math.max(0, parseInt(data.mtoThreshold, 10) || 0));
      formData.append("mtoLeadTimeWeeks", Math.max(1, parseInt(data.mtoLeadTimeWeeks, 10) || 4));
      formData.append("mtoMoqQuantity", Math.max(2, parseInt(data.mtoMoqQuantity, 10) || 6));
      if (data.mtoPrice !== "" && data.mtoPrice !== null && data.mtoPrice !== undefined && Number(data.mtoPrice) > 0) {
        formData.append("mtoPrice", parseFloat(data.mtoPrice));
      }
      if (colorVariants.length > 0) {
        formData.append("colorVariants", JSON.stringify(colorVariants));
      }
      formData.append("logoEligible", data.logoEligible ? "true" : "false");
      formData.append("maxLogos", Math.min(10, Math.max(1, parseInt(data.maxLogos, 10) || 1)));
      formData.append("brandId", Number(data.brandId));
      formData.append("modelId", Number(data.modelId));
      formData.append("typeId", Number(data.typeId));
      if (data.color) formData.append("color", data.color);
      if (data.description) formData.append("description", data.description);
      if (data.weightLb) formData.append("weightLb", parseFloat(data.weightLb));
      if (data.lengthIn) formData.append("lengthIn", parseFloat(data.lengthIn));
      if (data.widthIn) formData.append("widthIn", parseFloat(data.widthIn));
      if (data.heightIn) formData.append("heightIn", parseFloat(data.heightIn));
      if (data.seoTitle) formData.append("seoTitle", data.seoTitle);
      if (data.seoDescription) formData.append("seoDescription", data.seoDescription);
      if (data.seoKeywords) formData.append("seoKeywords", data.seoKeywords);
      if (data.slug) formData.append("slug", data.slug);
      if (data.imgAltOne) formData.append("imgAltOne", data.imgAltOne);
      if (data.imgAltTwo) formData.append("imgAltTwo", data.imgAltTwo);
      if (data.imgAltThree) formData.append("imgAltThree", data.imgAltThree);
      if (data.imgAltFour) formData.append("imgAltFour", data.imgAltFour);

      // Append images (up to 4)
      if (data.images && data.images.length > 0) {
        data.images.forEach((image, index) => {
          formData.append("images", image); // backend should handle multiple files with same key
        });
      }

      await formDataApi.post("/create-product", formData);

      toast.success("Product created successfully!");
      form.reset();
      setImagePreviews([]);
    } catch (error) {
      console.error("Error creating product:", error);
      toast.error(
        error.response?.data?.message ||
        "Failed to create product. Please check all fields and images."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const isEnclosure = () => {
    const selectedType = productTypes.find((t) => String(t.id) === watchedTypeId);
    return selectedType?.name === "Enclosure";
  };

  const handleImageRemove = (index) => {
    const newImages = watchedImages.filter((_, i) => i !== index);
    form.setValue("images", newImages.length > 0 ? newImages : undefined);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-4 max-w-4xl">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl font-bold">Create New Product</CardTitle>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                {/* ── Fishbowl Quick Autofill ─────────────────────────────── */}
                <div className="rounded-lg border bg-muted/40 p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5 font-medium text-sm text-foreground">
                        <Zap className="h-4 w-4 text-primary" />
                        <span>Autofill from Fishbowl</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Prefill product details, dimensions, price, and stock directly from Fishbowl ERP.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 sm:w-auto w-full">
                      <Input
                        placeholder="Fishbowl Part # (e.g. TEST-ENC-005)"
                        value={fishbowlLookupSku}
                        onChange={(e) => setFishbowlLookupSku(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleFishbowlLookup();
                          }
                        }}
                        className="h-9 sm:w-64 bg-background font-mono text-xs uppercase"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleFishbowlLookup}
                        disabled={isFetchingFishbowl || !fishbowlLookupSku.trim()}
                        className="h-9 shrink-0 gap-1.5"
                      >
                        {isFetchingFishbowl ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Fetching...
                          </>
                        ) : (
                          <>
                            <Zap className="h-3.5 w-3.5" />
                            Autofill
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                  {fishbowlLocationInfo && (
                    <div className="mt-3 pt-3 border-t border-primary/15 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-muted-foreground">
                        Fishbowl Warehouse Stock ({fishbowlLocationInfo.sku}):
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-medium ${
                          fishbowlLocationInfo.ny > 0
                            ? "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        NY Warehouse: {fishbowlLocationInfo.ny}
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-medium ${
                          fishbowlLocationInfo.dr > 0
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        DR Warehouse (Dominican Republic): {fishbowlLocationInfo.dr}
                      </span>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-semibold bg-primary/10 text-primary">
                        Primary Fulfillment: {fishbowlLocationInfo.primaryLocation}
                      </span>
                    </div>
                  )}
                </div>

                {/* Product Name */}
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Product Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Yamaha Drive2 PTV" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="sku"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>SKU</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g. jamtee-lgheather-navy-xxl-665871194038"
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel> Description </FormLabel>
                      <FormControl>
                        <Input placeholder="Product Description" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="regularPrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Regular Price (USD)</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" placeholder="12999.99" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="salePrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Sale Price (USD) - Optional</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="11999.99"
                            {...field}
                            value={field.value ?? ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Wholesale MOQ & Bulk Discount Settings */}
                <div className="rounded-lg border border-amber-200 bg-amber-50/50 dark:bg-amber-950/20 dark:border-amber-800/40 p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-foreground">
                        Wholesale MOQ &amp; Bulk Discount (Per Color / SKU)
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        Qty 1 is sold at regular price. Quantities between 2 and (MOQ - 1) are blocked. Ordering MOQ+ of this exact color unlocks the wholesale discount.
                      </p>
                    </div>
                    <FormField
                      control={form.control}
                      name="moqEnabled"
                      render={({ field }) => (
                        <FormItem className="flex items-center gap-2 space-y-0 shrink-0">
                          <FormControl>
                            <input
                              type="checkbox"
                              checked={Boolean(field.value)}
                              onChange={(e) => field.onChange(e.target.checked)}
                              className="h-4 w-4 rounded border-gray-300 accent-amber-500 cursor-pointer"
                            />
                          </FormControl>
                          <FormLabel className="text-sm font-medium cursor-pointer">
                            Enable MOQ
                          </FormLabel>
                        </FormItem>
                      )}
                    />
                  </div>

                  {watchedMoqEnabled && (
                    <div className="space-y-3 pt-2 border-t border-amber-200/70 dark:border-amber-800/40">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
                        <FormField
                          control={form.control}
                          name="moqPricingMode"
                          render={({ field }) => (
                            <FormItem className="sm:col-span-2 lg:col-span-6 min-w-0">
                              <FormLabel>Pricing Mode</FormLabel>
                              <Select
                                onValueChange={field.onChange}
                                value={field.value || "DISCOUNT"}
                              >
                                <FormControl>
                                  <SelectTrigger className="w-full min-w-0 bg-white dark:bg-background">
                                    <SelectValue placeholder="Select pricing mode" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="DISCOUNT">
                                    Cheaper at MOQ (Discount on 6+ pcs)
                                  </SelectItem>
                                  <SelectItem value="SURCHARGE">
                                    Higher for Qty 1 (+Markup on 1 pc)
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="moqQuantity"
                          render={({ field }) => (
                            <FormItem className="lg:col-span-3 min-w-0">
                              <FormLabel>Min Wholesale Qty (MOQ)</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  min="2"
                                  step="1"
                                  placeholder="6"
                                  className="w-full bg-white dark:bg-background"
                                  {...field}
                                  value={field.value ?? 6}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="moqDiscountPercent"
                          render={({ field }) => (
                            <FormItem className="lg:col-span-3 min-w-0">
                              <FormLabel>
                                {watchedMoqPricingMode === "SURCHARGE"
                                  ? "1-pc Markup (%)"
                                  : "MOQ Discount (%)"}
                              </FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  min="0"
                                  max={watchedMoqPricingMode === "SURCHARGE" ? "500" : "90"}
                                  step="0.5"
                                  placeholder="10"
                                  className="w-full bg-white dark:bg-background"
                                  {...field}
                                  value={field.value ?? 10}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      {(() => {
                        const base = Number(watchedSalePrice) > 0 ? Number(watchedSalePrice) : Number(watchedRegularPrice) || 0;
                        const moq = Math.max(2, parseInt(watchedMoqQuantity, 10) || 6);
                        const isSurcharge = watchedMoqPricingMode === "SURCHARGE";
                        const pct = Math.min(isSurcharge ? 500 : 90, Math.max(0, parseFloat(watchedMoqDiscount) || 0));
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
                    <FormField
                      control={form.control}
                      name="logoEligible"
                      render={({ field }) => (
                        <FormItem className="flex items-center gap-2 space-y-0 shrink-0">
                          <FormControl>
                            <input
                              type="checkbox"
                              checked={Boolean(field.value)}
                              onChange={(e) => field.onChange(e.target.checked)}
                              className="h-4 w-4 rounded border-gray-300 accent-blue-600 cursor-pointer"
                            />
                          </FormControl>
                          <FormLabel className="text-sm font-medium cursor-pointer">
                            Allow Custom Logos
                          </FormLabel>
                        </FormItem>
                      )}
                    />
                  </div>
                  {watchedLogoEligible && (
                    <div className="pt-2 border-t border-blue-200/70 dark:border-blue-800/40 max-w-xs">
                      <FormField
                        control={form.control}
                        name="maxLogos"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Maximum Logos Allowed per Item</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min="1"
                                max="10"
                                step="1"
                                placeholder="1"
                                {...field}
                                value={field.value ?? 1}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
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
                        When stock falls to/below threshold OR requested qty exceeds available stock, the entire order switches to MTO (in-stock inventory is NOT touched) with 4-week lead time &amp; Made-to-Order icon.
                      </p>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <FormField
                        control={form.control}
                        name="mtoEnabled"
                        render={({ field }) => (
                          <FormItem className="flex items-center gap-2 space-y-0">
                            <FormControl>
                              <input
                                type="checkbox"
                                checked={Boolean(field.value || watchedMtoAlways)}
                                onChange={(e) => field.onChange(e.target.checked)}
                                className="h-4 w-4 rounded border-gray-300 accent-orange-500 cursor-pointer"
                              />
                            </FormControl>
                            <FormLabel className="text-sm font-medium cursor-pointer">
                              Enable MTO
                            </FormLabel>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="mtoAlways"
                        render={({ field }) => (
                          <FormItem className="flex items-center gap-2 space-y-0">
                            <FormControl>
                              <input
                                type="checkbox"
                                checked={Boolean(field.value)}
                                onChange={(e) => {
                                  field.onChange(e.target.checked);
                                  if (e.target.checked) form.setValue("mtoEnabled", true);
                                }}
                                className="h-4 w-4 rounded border-gray-300 accent-red-600 cursor-pointer"
                              />
                            </FormControl>
                            <FormLabel className="text-sm font-medium cursor-pointer">
                              Always MTO (Qty 1–5 Off)
                            </FormLabel>
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>

                  {(watchedMtoEnabled || watchedMtoAlways) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-2 border-t border-orange-200/70 dark:border-orange-800/40">
                      <FormField
                        control={form.control}
                        name="mtoThreshold"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>MTO Stock Threshold</FormLabel>
                            <FormControl>
                              <Input type="number" min="0" step="1" placeholder="0" {...field} value={field.value ?? 0} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="mtoMoqQuantity"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>MTO Minimum Qty</FormLabel>
                            <FormControl>
                              <Input type="number" min="2" step="1" placeholder="6" {...field} value={field.value ?? 6} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="mtoLeadTimeWeeks"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Lead Time (Weeks)</FormLabel>
                            <FormControl>
                              <Input type="number" min="1" step="1" placeholder="4" {...field} value={field.value ?? 4} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="mtoPrice"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Custom MTO Price ($)</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="Optional"
                                {...field}
                                value={field.value ?? ""}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  )}
                </div>

                {/* Multi-Color Variants Builder (Configurator + QuickShop + Fishbowl) */}
                <div className="md:col-span-2 rounded-lg border border-purple-200 bg-purple-50/40 dark:bg-purple-950/20 dark:border-purple-800/40 p-4 space-y-3">
                  <div>
                    <h4 className="text-sm font-semibold text-foreground">
                      Multi-Color Variants (Optional — Creates Separate Color SKUs &amp; Syncs Each to Fishbowl)
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      Select multiple colors below to create all color variants in one click (matches 3D Configurator &amp; QuickShop color swatches). Leave empty to create a single product.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {PRESET_COLORS.map((preset) => {
                      const active = colorVariants.some(
                        (v) => v.color.toLowerCase() === preset.name.toLowerCase()
                      );
                      return (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => togglePresetColor(preset)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                            active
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
                          addCustomColorVariant();
                        }
                      }}
                    />
                    <Button type="button" variant="outline" onClick={addCustomColorVariant}>
                      Add
                    </Button>
                  </div>

                  {colorVariants.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-purple-200/70">
                      <p className="text-xs font-semibold text-purple-900 dark:text-purple-200">
                        {colorVariants.length} Color Variant(s) Will Be Created:
                      </p>
                      <div className="space-y-2">
                        {colorVariants.map((v, idx) => (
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
                              onChange={(e) => updateColorVariantField(idx, "sku", e.target.value)}
                              className="h-8 text-xs"
                            />
                            <Input
                              type="number"
                              min="0"
                              placeholder="Stock"
                              value={v.stock}
                              onChange={(e) => updateColorVariantField(idx, "stock", e.target.value)}
                              className="h-8 text-xs"
                            />
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="Price ($)"
                              value={v.regularPrice}
                              onChange={(e) => updateColorVariantField(idx, "regularPrice", e.target.value)}
                              className="h-8 text-xs"
                            />
                            <div className="flex items-center justify-between gap-2">
                              <label className="flex items-center gap-1.5 cursor-pointer text-[11px]">
                                <input
                                  type="checkbox"
                                  checked={Boolean(v.mtoAlways)}
                                  onChange={(e) => updateColorVariantField(idx, "mtoAlways", e.target.checked)}
                                  className="h-3.5 w-3.5 accent-orange-500"
                                />
                                Always MTO
                              </label>
                              <button
                                type="button"
                                onClick={() => setColorVariants((prev) => prev.filter((_, i) => i !== idx))}
                                className="text-red-500 hover:text-red-700 p-1"
                                title="Remove color"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <FormField
                  control={form.control}
                  name="stock"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Stock Quantity</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min="0"
                          placeholder="5 (defaults to 0)"
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lengthIn"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Length (inches)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min="0"
                          placeholder="5 (defaults to 0)"
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="widthIn"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Width (inches)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min="0"
                          placeholder="5 (defaults to 0)"
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="heightIn"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Height (inches)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min="0"
                          placeholder="5 (defaults to 0)"
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="weightLb"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Weight in (pounds)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min="0"
                          placeholder="5 (defaults to 0)"
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Images Upload */}
                <FormField
                  control={form.control}
                  name="images"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Product Images (up to 4)</FormLabel>
                      <FormControl>
                        <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                          <Input
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            id="image-upload"
                            onChange={(e) => {
                              const files = Array.from(e.target.files || []);
                              if (files.length > 4) {
                                toast.error("Maximum 4 images allowed");
                                return;
                              }
                              const current = watchedImages || [];
                              const combined = [...current, ...files].slice(0, 4);
                              field.onChange(combined);
                            }}
                          />
                          <label
                            htmlFor="image-upload"
                            className="cursor-pointer flex flex-col items-center gap-3"
                          >
                            <Upload className="w-10 h-10 text-gray-400" />
                            <span className="text-sm text-gray-600">
                              Click to upload images or drag & drop
                            </span>
                            <span className="text-xs text-gray-500">
                              PNG, JPG, GIF up to 10MB each
                            </span>
                          </label>
                        </div>
                      </FormControl>

                      {/* Image Previews */}
                      {imagePreviews.length > 0 && (
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                          {imagePreviews.map((preview, index) => (
                            <div key={index} className="relative group">
                              <img
                                src={preview}
                                alt={`Preview ${index + 1}`}
                                className="w-full h-48 object-cover rounded-lg border"
                              />
                              <button
                                type="button"
                                onClick={() => handleImageRemove(index)}
                                className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition"
                              >
                                <X className="w-4 h-4" />
                              </button>
                              <div className="text-center text-sm mt-1">
                                Image {index + 1}
                              </div>
                              <div className="mt-2">
                                <Input
                                  placeholder={`Alt text for image ${index + 1}`}
                                  {...form.register(`imgAlt${index === 0 ? "One" : index === 1 ? "Two" : index === 2 ? "Three" : "Four"}`)}
                                  className="text-xs h-7"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {imagePreviews.length === 0 && (
                        <p className="text-sm text-gray-500 mt-2 text-center">
                          <ImageIcon className="w-5 h-5 inline mr-1" />
                          No images selected yet
                        </p>
                      )}

                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Brand */}
                <FormField
                  control={form.control}
                  name="brandId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Brand</FormLabel>
                      <Select
                        onValueChange={(value) => {
                          field.onChange(value);
                          form.setValue("modelId", "");
                        }}
                        value={field.value}
                        disabled={loadingBrands}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={loadingBrands ? "Loading brands..." : "Select a brand"}
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {brands.map((brand) => (
                            <SelectItem key={brand.id} value={String(brand.id)}>
                              {brand.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Model */}
                <FormField
                  control={form.control}
                  name="modelId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Model</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                        disabled={!watchedBrandId || loadingModels || models.length === 0}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={
                                !watchedBrandId
                                  ? "Select a brand first"
                                  : loadingModels
                                    ? "Loading models..."
                                    : models.length === 0
                                      ? "No models available"
                                      : "Select a model"
                              }
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {models.map((model) => (
                            <SelectItem key={model.id} value={String(model.id)}>
                              {model.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Product Type */}
                <FormField
                  control={form.control}
                  name="typeId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Product Type</FormLabel>
                      <Select
                        onValueChange={(value) => {
                          field.onChange(value);
                          if (!isEnclosure()) {
                            form.setValue("color", "");
                          }
                        }}
                        value={field.value}
                        disabled={loadingTypes}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={loadingTypes ? "Loading types..." : "Select product type"}
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {productTypes.map((type) => (
                            <SelectItem key={type.id} value={String(type.id)}>
                              {type.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Color - Only for Enclosure */}
                {isEnclosure() && (
                  <FormField
                    control={form.control}
                    name="color"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Color (Required for Enclosure)</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. Sapphire Blue, Carbon Fiber"
                            {...field}
                            value={field.value ?? ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                {/* SEO Section */}
                <div className="border-t pt-6">
                  <h3 className="text-lg font-semibold mb-4">SEO Settings</h3>
                  <div className="grid grid-cols-1 gap-6">
                    <FormField
                      control={form.control}
                      name="slug"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>URL Slug</FormLabel>
                          <FormControl>
                            <Input placeholder="product-url-slug" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="seoTitle"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Meta Title</FormLabel>
                          <FormControl>
                            <Input placeholder="SEO Title" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="seoDescription"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Meta Description</FormLabel>
                          <FormControl>
                            <Input placeholder="SEO Description" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="seoKeywords"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Meta Keywords</FormLabel>
                          <FormControl>
                            <Input placeholder="keyword1, keyword2" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  disabled={isSubmitting || loadingBrands || loadingTypes}
                >
                  {isSubmitting ? "Creating Product..." : "Create Product"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}