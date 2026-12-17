const { PrismaClient } = require("@prisma/client");
const { put, del } = require("@vercel/blob");
const prisma = new PrismaClient();
const path = require("path");
const fs = require("fs");
const fishbowl = require("../services/fishbowlService");

// ==================== CREATE PRODUCT ====================
const createProduct = async (req, res) => {
  try {
    const {
      name,
      sku,
      regularPrice,
      salePrice,
      stock = 0,
      color,
      brandId,
      modelId,
      typeId,
      weightLb,
      lengthIn,
      widthIn,
      heightIn,
      description,
      seoTitle,
      seoDescription,
      seoKeywords,
      slug,
      imgAltOne,
      imgAltTwo,
      imgAltThree,
      imgAltFour,
      moqEnabled,
      moqQuantity,
      moqDiscountPercent,
      moqPricingMode,
      mtoEnabled,
      mtoAlways,
      mtoThreshold,
      mtoLeadTimeWeeks,
      mtoMoqQuantity,
      mtoPrice,
      colorVariants,
      logoEligible,
      maxLogos,
    } = req.body;

    if (!name || !regularPrice || !brandId || !modelId || !typeId) {
      return res.status(400).json({ message: "Required fields missing" });
    }

    const parsedRegularPrice = parseFloat(regularPrice);
    const parsedSalePrice = salePrice ? parseFloat(salePrice) : null;
    const parsedStock = parseInt(stock, 10);
    const parsedBrandId = parseInt(brandId, 10);
    const parsedModelId = parseInt(modelId, 10);
    const parsedTypeId = parseInt(typeId, 10);
    const parsedWeightLb = weightLb ? parseFloat(weightLb) : null;
    const parsedLengthIn = lengthIn ? parseFloat(lengthIn) : null;
    const parsedWidthIn = widthIn ? parseFloat(widthIn) : null;
    const parsedHeightIn = heightIn ? parseFloat(heightIn) : null;
    const parsedMoqEnabled = moqEnabled === true || moqEnabled === "true" || moqEnabled === "1" || moqEnabled === 1;
    const parsedMoqQuantity = Math.max(2, parseInt(moqQuantity, 10) || 6);
    const parsedMoqPricingMode = String(moqPricingMode || "DISCOUNT").toUpperCase() === "SURCHARGE" ? "SURCHARGE" : "DISCOUNT";
    const maxMoqPct = parsedMoqPricingMode === "SURCHARGE" ? 500 : 90;
    const parsedMoqDiscountPercent = moqDiscountPercent !== undefined && moqDiscountPercent !== "" && moqDiscountPercent !== null
      ? Math.min(maxMoqPct, Math.max(0, parseFloat(moqDiscountPercent) || 0))
      : 10;
    const parsedLogoEligible = logoEligible === true || logoEligible === "true" || logoEligible === "1" || logoEligible === 1;
    const parsedMaxLogos = Math.min(10, Math.max(1, parseInt(maxLogos, 10) || 1));
    const parsedMtoAlways = mtoAlways === true || mtoAlways === "true" || mtoAlways === "1" || mtoAlways === 1;
    const parsedMtoEnabled = parsedMtoAlways || mtoEnabled === true || mtoEnabled === "true" || mtoEnabled === "1" || mtoEnabled === 1;
    const parsedMtoThreshold = Math.max(0, parseInt(mtoThreshold, 10) || 0);
    const parsedMtoLeadTimeWeeks = Math.max(1, parseInt(mtoLeadTimeWeeks, 10) || 4);
    const parsedMtoMoqQuantity = Math.max(2, parseInt(mtoMoqQuantity, 10) || 6);
    const parsedMtoPrice = mtoPrice !== undefined && mtoPrice !== "" && mtoPrice !== null && parseFloat(mtoPrice) > 0
      ? parseFloat(mtoPrice)
      : null;

    // Parse optional multi-color variants array (e.g. from Admin multi-color creator)
    let parsedColorVariants = [];
    if (colorVariants) {
      try {
        const rawList = typeof colorVariants === "string" ? JSON.parse(colorVariants) : colorVariants;
        if (Array.isArray(rawList)) {
          parsedColorVariants = rawList
            .filter((v) => v && String(v.color || "").trim())
            .map((v) => ({
              color: String(v.color).trim(),
              sku: v.sku ? String(v.sku).trim() : null,
              stock: v.stock !== undefined && v.stock !== "" && v.stock !== null ? parseInt(v.stock, 10) : parsedStock,
              regularPrice: v.regularPrice !== undefined && v.regularPrice !== "" && v.regularPrice !== null ? parseFloat(v.regularPrice) : parsedRegularPrice,
              salePrice: v.salePrice !== undefined && v.salePrice !== "" && v.salePrice !== null ? parseFloat(v.salePrice) : parsedSalePrice,
              mtoAlways: v.mtoAlways !== undefined ? Boolean(v.mtoAlways) : parsedMtoAlways,
            }));
        }
      } catch (parseErr) {
        console.warn("Could not parse colorVariants JSON:", parseErr.message);
      }
    }

    // Validation
    if (isNaN(parsedRegularPrice) || parsedRegularPrice <= 0) {
      return res.status(400).json({ message: "regularPrice must be > 0" });
    }

    const imageFields = { imageOne: null, imageTwo: null, imageThree: null, imageFour: null };
    const uploadedFiles = req.files || [];
    if (uploadedFiles.length > 4) {
      return res.status(400).json({ message: "Max 4 images allowed" });
    }

    uploadedFiles.forEach((file, index) => {
      if (index < 4) {
        const field = `image${['One','Two','Three','Four'][index]}`;
        imageFields[field] = `${file.filename}`;
      }
    });

    const slugify = (val) =>
      String(val || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

    const colorCode = (val) =>
      String(val || "")
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 4) || "CLR";

    const variantsToCreate =
      parsedColorVariants.length > 0
        ? parsedColorVariants
        : [
            {
              color: color?.trim() || null,
              sku: sku?.trim() || null,
              stock: parsedStock,
              regularPrice: parsedRegularPrice,
              salePrice: parsedSalePrice,
              mtoAlways: parsedMtoAlways,
            },
          ];

    const baseSlug = slug?.trim() || slugify(name);
    const baseSku = sku?.trim() || null;
    const createdProducts = [];

    for (let idx = 0; idx < variantsToCreate.length; idx++) {
      const variant = variantsToCreate[idx];
      const isMulti = variantsToCreate.length > 1;
      const colorSlugPart = variant.color ? slugify(variant.color) : `v${idx + 1}`;
      const variantSlug = isMulti ? `${baseSlug}-${colorSlugPart}` : baseSlug;
      const variantSku =
        variant.sku ||
        (baseSku ? (isMulti ? `${baseSku}-${colorCode(variant.color)}` : baseSku) : null);
      const variantMtoAlways = Boolean(variant.mtoAlways);
      const variantMtoEnabled = variantMtoAlways || parsedMtoEnabled;

      const product = await prisma.product.create({
        data: {
          name: name.trim(),
          sku: variantSku,
          regularPrice: Number.isFinite(variant.regularPrice) && variant.regularPrice > 0 ? variant.regularPrice : parsedRegularPrice,
          salePrice: variant.salePrice,
          stock: Number.isFinite(variant.stock) ? variant.stock : parsedStock,
          moqEnabled: parsedMoqEnabled,
          moqQuantity: parsedMoqQuantity,
          moqDiscountPercent: parsedMoqDiscountPercent,
          moqPricingMode: parsedMoqPricingMode,
          mtoEnabled: variantMtoEnabled,
          mtoAlways: variantMtoAlways,
          mtoThreshold: parsedMtoThreshold,
          mtoLeadTimeWeeks: parsedMtoLeadTimeWeeks,
          mtoMoqQuantity: parsedMtoMoqQuantity,
          mtoPrice: parsedMtoPrice,
          logoEligible: parsedLogoEligible,
          maxLogos: parsedMaxLogos,
          color: variant.color,
          brandId: parsedBrandId,
          modelId: parsedModelId,
          typeId: parsedTypeId,
          weightLb: parsedWeightLb,
          lengthIn: parsedLengthIn,
          widthIn: parsedWidthIn,
          heightIn: parsedHeightIn,
          description: description?.trim() || null,
          seoTitle, seoDescription, seoKeywords,
          slug: variantSlug,
          ...imageFields,
          imgAltOne, imgAltTwo, imgAltThree, imgAltFour,
        },
        include: { brand: { select: { name: true } }, model: { select: { name: true } }, productType: { select: { name: true } } },
      });

      // ─── Sync each color variant with Fishbowl (non-fatal if Fishbowl server is offline) ───
      try {
        const fbResult = await fishbowl.syncProduct(product);
        if (fbResult?.partNumber) {
          product.fishbowlPartNumber = fbResult.partNumber;

          const fbStock = await fishbowl.getPartInventory(fbResult.partNumber);
          const updateData = { fishbowlPartNumber: fbResult.partNumber };
          if (fbStock !== null) {
            updateData.stock = fbStock;
            product.stock = fbStock;
          }

          await prisma.product.update({
            where: { id: product.id },
            data: updateData,
          });
          console.log(`[Fishbowl Sync] Product ${product.id} (${variant.color || "default"}) synced as part "${fbResult.partNumber}" (Stock: ${product.stock})`);
        }
      } catch (fbErr) {
        console.error(`[Fishbowl Sync Warning] Failed to sync product ${product.id} (${variant.color || "default"}) to Fishbowl:`, fbErr.message);
      }

      createdProducts.push(product);
    }

    res.status(201).json({
      message:
        createdProducts.length > 1
          ? `Created ${createdProducts.length} color variants`
          : "Product created",
      product: createdProducts[0],
      products: createdProducts,
    });
  } catch (error) {
    console.error("Create product error:", error);
    res.status(500).json({ message: "Failed to create product", error: error.message });
  }
};
// ==================== BULK CREATE ===================


// ==================== UPDATE PRODUCT ====================
const updateProduct = async (req, res) => {
  const { id } = req.params;
  const {
    name, sku, regularPrice, salePrice, stock, color, brandId, modelId, typeId,
    weightLb, lengthIn, widthIn, heightIn, description, seoTitle,
    seoDescription, seoKeywords, slug, imgAltOne, imgAltTwo, imgAltThree, imgAltFour,
    moqEnabled, moqQuantity, moqDiscountPercent, moqPricingMode,
    mtoEnabled, mtoAlways, mtoThreshold, mtoLeadTimeWeeks, mtoMoqQuantity, mtoPrice,
    logoEligible, maxLogos,
  } = req.body;

  try {
    const productId = parseInt(id);
    const existing = await prisma.product.findUnique({ where: { id: productId } });
    if (!existing) return res.status(404).json({ message: "Product not found" });

    const currentImages = {
      imageOne: existing.imageOne,
      imageTwo: existing.imageTwo,
      imageThree: existing.imageThree,
      imageFour: existing.imageFour,
    };

    const imageFields = ["imageOne", "imageTwo", "imageThree", "imageFour"];
    for (const field of imageFields) {
      const file = req.files?.[field]?.[0];
      const remove = req.body[`remove_${field}`] === 'true';

      if (remove && currentImages[field]) {
        const oldPath = path.join(process.cwd(), "uploads", "products", path.basename(currentImages[field]));
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
        currentImages[field] = null;
      } else if (file) {
        if (currentImages[field]) {
          const oldPath = path.join(process.cwd(), "uploads", "products", path.basename(currentImages[field]));
          if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
        }
        currentImages[field] = `/${file.filename}`;
      }
    }

    const updateData = {};
    if (name !== undefined) updateData.name = name.trim();
    if (sku !== undefined) updateData.sku = sku?.trim() || null;
    if (regularPrice !== undefined) updateData.regularPrice = parseFloat(regularPrice);
    if (salePrice !== undefined) updateData.salePrice = salePrice ? parseFloat(salePrice) : null;
    if (stock !== undefined) updateData.stock = parseInt(stock, 10);
    if (moqEnabled !== undefined) {
      updateData.moqEnabled = moqEnabled === true || moqEnabled === "true" || moqEnabled === "1" || moqEnabled === 1;
    }
    if (moqQuantity !== undefined && moqQuantity !== "") {
      updateData.moqQuantity = Math.max(2, parseInt(moqQuantity, 10) || 6);
    }
    if (moqPricingMode !== undefined && moqPricingMode !== "") {
      updateData.moqPricingMode = String(moqPricingMode).toUpperCase() === "SURCHARGE" ? "SURCHARGE" : "DISCOUNT";
    }
    if (moqDiscountPercent !== undefined && moqDiscountPercent !== "") {
      const effectiveMode = updateData.moqPricingMode || existing.moqPricingMode || "DISCOUNT";
      const maxPct = effectiveMode === "SURCHARGE" ? 500 : 90;
      updateData.moqDiscountPercent = Math.min(maxPct, Math.max(0, parseFloat(moqDiscountPercent) || 0));
    }
    if (logoEligible !== undefined) {
      updateData.logoEligible = logoEligible === true || logoEligible === "true" || logoEligible === "1" || logoEligible === 1;
    }
    if (maxLogos !== undefined && maxLogos !== "") {
      updateData.maxLogos = Math.min(10, Math.max(1, parseInt(maxLogos, 10) || 1));
    }
    if (mtoAlways !== undefined) {
      updateData.mtoAlways = mtoAlways === true || mtoAlways === "true" || mtoAlways === "1" || mtoAlways === 1;
      if (updateData.mtoAlways) updateData.mtoEnabled = true;
    }
    if (mtoEnabled !== undefined) {
      const parsed = mtoEnabled === true || mtoEnabled === "true" || mtoEnabled === "1" || mtoEnabled === 1;
      updateData.mtoEnabled = updateData.mtoAlways ? true : parsed;
    }
    if (mtoThreshold !== undefined && mtoThreshold !== "") {
      updateData.mtoThreshold = Math.max(0, parseInt(mtoThreshold, 10) || 0);
    }
    if (mtoLeadTimeWeeks !== undefined && mtoLeadTimeWeeks !== "") {
      updateData.mtoLeadTimeWeeks = Math.max(1, parseInt(mtoLeadTimeWeeks, 10) || 4);
    }
    if (mtoMoqQuantity !== undefined && mtoMoqQuantity !== "") {
      updateData.mtoMoqQuantity = Math.max(2, parseInt(mtoMoqQuantity, 10) || 6);
    }
    if (mtoPrice !== undefined) {
      updateData.mtoPrice =
        mtoPrice === "" || mtoPrice === null || mtoPrice === "null"
          ? null
          : parseFloat(mtoPrice) > 0
          ? parseFloat(mtoPrice)
          : null;
    }
    if (color !== undefined) updateData.color = color?.trim() || null;
    if (brandId !== undefined) updateData.brandId = parseInt(brandId, 10);
    if (modelId !== undefined) updateData.modelId = parseInt(modelId, 10);
    if (typeId !== undefined) updateData.typeId = parseInt(typeId, 10);
    if (weightLb !== undefined) updateData.weightLb = weightLb ? parseFloat(weightLb) : null;
    if (lengthIn !== undefined) updateData.lengthIn = lengthIn ? parseFloat(lengthIn) : null;
    if (widthIn !== undefined) updateData.widthIn = widthIn ? parseFloat(widthIn) : null;
    if (heightIn !== undefined) updateData.heightIn = heightIn ? parseFloat(heightIn) : null;
    if (description !== undefined) updateData.description = description?.trim() || null;
    if (seoTitle !== undefined) updateData.seoTitle = seoTitle?.trim() || null;
    if (seoDescription !== undefined) updateData.seoDescription = seoDescription?.trim() || null;
    if (seoKeywords !== undefined) updateData.seoKeywords = seoKeywords?.trim() || null;
    if (slug !== undefined) updateData.slug = slug?.trim() || null;
    if (imgAltOne !== undefined) updateData.imgAltOne = imgAltOne?.trim() || null;
    if (imgAltTwo !== undefined) updateData.imgAltTwo = imgAltTwo?.trim() || null;
    if (imgAltThree !== undefined) updateData.imgAltThree = imgAltThree?.trim() || null;
    if (imgAltFour !== undefined) updateData.imgAltFour = imgAltFour?.trim() || null;

    Object.assign(updateData, currentImages);

    const updatedProduct = await prisma.product.update({
      where: { id: productId },
      data: updateData,
      include: { brand: { select: { name: true } }, model: { select: { name: true } }, productType: { select: { name: true } } },
    });

    // Sync updated product with Fishbowl
    try {
      const fbResult = await fishbowl.syncProduct(updatedProduct);
      if (fbResult?.partNumber && !updatedProduct.fishbowlPartNumber) {
        await prisma.product.update({
          where: { id: updatedProduct.id },
          data: { fishbowlPartNumber: fbResult.partNumber },
        });
      }
    } catch (fbErr) {
      console.warn(`[Fishbowl Sync Warning] Failed to update product ${updatedProduct.id} in Fishbowl:`, fbErr.message);
    }

    res.status(200).json({ message: "Product updated", product: updatedProduct });
  } catch (error) {
    console.error("Update product error:", error);
    if (error.code === 'P2002' && (error.meta?.target?.includes('sku') || String(error.message).includes('sku'))) {
      return res.status(400).json({ message: `SKU "${sku}" is already assigned to another product.` });
    }
    res.status(500).json({ message: "Failed to update product", error: error.message });
  }
};

// ==================== BULK UPDATE ====================


// ==================== BULK DELETE ====================
const bulkDeleteProducts = async (req, res) => {
  const { ids } = req.body;

  try {
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: "Product IDs are required" });
    }

    const parsedIds = ids.map((id) => parseInt(id));

    // Find products before deletion to retrieve their SKU/fishbowlPartNumber
    const productsToDelete = await prisma.product.findMany({
      where: { id: { in: parsedIds } },
      select: { id: true, sku: true, fishbowlPartNumber: true },
    });

    const result = await prisma.product.deleteMany({
      where: { id: { in: parsedIds } },
    });

    // Asynchronously deactivate each product in Fishbowl
    for (const prod of productsToDelete) {
      const fbPartNum = prod.fishbowlPartNumber || prod.sku;
      if (fbPartNum) {
        fishbowl.deactivateProduct(fbPartNum).catch((err) => {
          console.error(`[Fishbowl Deactivate Error for ${fbPartNum}]:`, err.message);
        });
      }
    }

    res.status(200).json({
      message: `Deleted ${result.count} product(s) successfully`,
      count: result.count,
    });
  } catch (error) {
    console.error("Error bulk deleting products:", error);
    res
      .status(500)
      .json({ message: "Internal server error", error: error.message });
  }
};

// ==================== GET ALL (PAGINATED) ====================
const getAllProductsPagination = async (req, res) => {
  const {
    page = 1,
    limit = 10,
    search = "",
    sort = "id",
    order = "desc",
    brand,
    modelId,
  } = req.query;

  const skip = (page - 1) * limit;

  try {
    const where = {
      // 🔍 Search filter
      ...(search && {
        OR: [
          { name: { contains: search } },
          { seoTitle: { contains: search } },
          { seoKeywords: { contains: search } },
          { slug: { contains: search } },
          { brand: { name: { contains: search } } },
          { model: { name: { contains: search } } },
        ],
      }),

      // 🏷 Brand filter
      ...(brand && {
        brand: {
          name: {
            equals: brand,
          },
        },
      }),

      // 🧩 Model filter
      ...(modelId && {
        modelId: Number(modelId),
      }),
    };

    const [products, totalItems] = await Promise.all([
      prisma.product.findMany({
        where,
        skip: Number(skip),
        take: Number(limit),
        orderBy: { [sort]: order.toLowerCase() },
        include: {
          brand: { select: { name: true } },
          model: { select: { name: true } },
          productType: { select: { name: true } },
        },
      }),
      prisma.product.count({ where }),
    ]);

    res.status(200).json({
      data: products,
      pagination: {
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
        currentPage: Number(page),
        limit: Number(limit),
      },
    });
  } catch (error) {
    console.error("Error fetching products:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// ==================== GET BY ID ====================
const getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    const product = await prisma.product.findUnique({
      where: { id: parseInt(id) },
      include: {
        brand: { select: { id: true, name: true } },
        model: { select: { id: true, name: true } },
        productType: { select: { id: true, name: true } },
      },
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const colorVariants = await prisma.product.findMany({
      where: {
        name: product.name,
        brandId: product.brandId,
        modelId: product.modelId,
        typeId: product.typeId,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        sku: true,
        color: true,
        stock: true,
        regularPrice: true,
        salePrice: true,
        imageOne: true,
        moqEnabled: true,
        moqQuantity: true,
        moqDiscountPercent: true,
        moqPricingMode: true,
        mtoEnabled: true,
        mtoAlways: true,
        mtoThreshold: true,
        mtoLeadTimeWeeks: true,
        mtoMoqQuantity: true,
        mtoPrice: true,
      },
      orderBy: { id: "asc" },
    });

    res.status(200).json({ ...product, colorVariants });
  } catch (error) {
    console.error("Error fetching product:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// ==================== GET BY SLUG ====================
const getProductBySlug = async (req, res) => {
  try {
    const { slug } = req.params;

    const product = await prisma.product.findUnique({
      where: { slug: slug },
      include: {
        brand: { select: { id: true, name: true } },
        model: { select: { id: true, name: true } },
        productType: { select: { id: true, name: true } },
      },
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const colorVariants = await prisma.product.findMany({
      where: {
        name: product.name,
        brandId: product.brandId,
        modelId: product.modelId,
        typeId: product.typeId,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        sku: true,
        color: true,
        stock: true,
        regularPrice: true,
        salePrice: true,
        imageOne: true,
        moqEnabled: true,
        moqQuantity: true,
        moqDiscountPercent: true,
        moqPricingMode: true,
        mtoEnabled: true,
        mtoAlways: true,
        mtoThreshold: true,
        mtoLeadTimeWeeks: true,
        mtoMoqQuantity: true,
        mtoPrice: true,
      },
      orderBy: { id: "asc" },
    });

    res.status(200).json({ ...product, colorVariants });
  } catch (error) {
    console.error("Error fetching product by slug:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// ==================== GET LATEST ====================
const getLatestProducts = async (req, res) => {
  try {
    const products = await prisma.product.findMany({
      take: 10,
      orderBy: { createdAt: "desc" },
      include: {
        brand: { select: { name: true } },
        model: { select: { name: true } },
        productType: { select: { name: true } },
      },
    });

    res.status(200).json(products);
  } catch (error) {
    console.error("Error fetching latest products:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// ==================== TOGGLE STOCK (PATCH) ====================
const toggleProductStock = async (req, res) => {
  try {
    const { id } = req.params;
    const { stock } = req.body; // boolean or number

    const product = await prisma.product.findUnique({
      where: { id: parseInt(id) },
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const newStock = stock !== undefined ? parseInt(stock) : product.stock;

    const updated = await prisma.product.update({
      where: { id: parseInt(id) },
      data: { stock: newStock },
    });

    res.json({ message: "Stock updated successfully", product: updated });
  } catch (error) {
    console.error("Error toggling stock:", error);
    res.status(500).json({ message: "Something went wrong" });
  }
};

// ==================== CSV IMPORT ====================
// Accepts rows in the same format as "Export All Products" (the master sheet).
// Matches existing products by ID -> SKU -> (name, brand, model, type, color)
// and updates them; otherwise creates a new product. Only columns present in
// the CSV are written on update, so partial sheets don't wipe other fields.
const looseKey = (v) => String(v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

const csvStr = (v) => {
  if (v === undefined) return undefined;
  if (v === null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
};

const csvNum = (v, field, isInt = false) => {
  if (v === undefined) return undefined;
  const s = String(v ?? "").replace(/[$,\s]/g, "");
  if (s === "") return null;
  const n = Number(s);
  if (!Number.isFinite(n)) throw new Error(`Invalid number in "${field}": ${v}`);
  return isInt ? Math.trunc(n) : n;
};

const importProductsFromCSV = async (req, res) => {
  const { products, autoCreate = false } = req.body;

  if (!Array.isArray(products) || products.length === 0) {
    return res.status(400).json({ message: "No products provided" });
  }

  try {
    const [brands, types, models] = await Promise.all([
      prisma.brand.findMany({ select: { id: true, name: true } }),
      prisma.productType.findMany({ select: { id: true, name: true } }),
      prisma.model.findMany({ select: { id: true, name: true, brandId: true } }),
    ]);

    // Exact (case-insensitive) match first, then loose match ignoring spaces/punctuation
    // so "Ez-Go" matches "E-Z-GO" and "Club Car" matches "ClubCar".
    const findByName = (list, name) => {
      const lower = String(name).trim().toLowerCase();
      return (
        list.find((x) => x.name.trim().toLowerCase() === lower) ||
        list.find((x) => looseKey(x.name) === looseKey(name))
      );
    };

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors = [];

    for (let i = 0; i < products.length; i++) {
      const row = products[i];
      const rowNo = row._row ?? i + 1;
      const name = csvStr(row.name);

      try {
        const brandName = csvStr(row.brand);
        const modelName = csvStr(row.model);
        const typeName = csvStr(row.type);

        if (!name || !brandName || !modelName || !typeName) {
          throw new Error("Name, Brand, Model and Type are required");
        }

        let brand = findByName(brands, brandName);
        if (!brand) {
          if (!autoCreate) throw new Error(`Brand "${brandName}" not found`);
          brand = await prisma.brand.create({ data: { name: brandName }, select: { id: true, name: true } });
          brands.push(brand);
        }

        let type = findByName(types, typeName);
        if (!type) {
          if (!autoCreate) throw new Error(`Product Type "${typeName}" not found`);
          type = await prisma.productType.create({ data: { name: typeName }, select: { id: true, name: true } });
          types.push(type);
        }

        let model = findByName(
          models.filter((m) => m.brandId === brand.id),
          modelName
        );
        if (!model) {
          if (!autoCreate) throw new Error(`Model "${modelName}" not found for brand "${brand.name}"`);
          model = await prisma.model.create({
            data: { name: modelName, brandId: brand.id },
            select: { id: true, name: true, brandId: true },
          });
          models.push(model);
        }

        const sku = csvStr(row.sku);
        const color = csvStr(row.color);

        const data = {
          name,
          brandId: brand.id,
          modelId: model.id,
          typeId: type.id,
          sku,
          color,
          stock: csvNum(row.stock, "Stock", true),
          regularPrice: csvNum(row.regularPrice, "Regular Price"),
          salePrice: csvNum(row.salePrice, "Sale Price"),
          weightLb: csvNum(row.weightLb, "Weight (lb)"),
          lengthIn: csvNum(row.lengthIn, "Length (in)"),
          widthIn: csvNum(row.widthIn, "Width (in)"),
          heightIn: csvNum(row.heightIn, "Height (in)"),
          description: csvStr(row.description),
          seoTitle: csvStr(row.seoTitle),
          seoDescription: csvStr(row.seoDescription),
          seoKeywords: csvStr(row.seoKeywords),
          slug: csvStr(row.slug),
          imageOne: csvStr(row.imageOne),
          imgAltOne: csvStr(row.imgAltOne),
          imageTwo: csvStr(row.imageTwo),
          imgAltTwo: csvStr(row.imgAltTwo),
          imageThree: csvStr(row.imageThree),
          imgAltThree: csvStr(row.imgAltThree),
          imageFour: csvStr(row.imageFour),
          imgAltFour: csvStr(row.imgAltFour),
          fishbowlPartNumber: csvStr(row.fishbowlPartNumber),
        };

        // Drop columns that weren't in the CSV so updates don't touch them
        Object.keys(data).forEach((k) => data[k] === undefined && delete data[k]);

        // ---------- Find existing: ID -> SKU -> composite ----------
        let existing = null;
        const id = csvNum(row.id, "ID", true);
        if (id) existing = await prisma.product.findUnique({ where: { id } });
        if (!existing && sku) existing = await prisma.product.findUnique({ where: { sku } });
        if (!existing) {
          existing = await prisma.product.findFirst({
            where: {
              name,
              brandId: brand.id,
              modelId: model.id,
              typeId: type.id,
              color: color ?? null,
            },
          });
        }

        if (existing) {
          if (data.regularPrice === null) delete data.regularPrice;
          if (data.stock === null) data.stock = 0;
          if (data.description === null) data.description = "";
          await prisma.product.update({ where: { id: existing.id }, data });
          updated++;
        } else {
          await prisma.product.create({
            data: {
              ...data,
              stock: data.stock ?? 0,
              regularPrice: data.regularPrice ?? 0,
              description: data.description ?? "",
            },
          });
          created++;
        }
      } catch (err) {
        skipped++;
        let message = err.message;
        if (err.code === "P2002") {
          const target = String(err.meta?.target ?? "");
          message = `Duplicate value for unique field (${target || "sku/slug/fishbowl part"}) — already used by another product`;
        } else if (err.code) {
          message = message.split("\n").filter(Boolean).pop();
        }
        errors.push({ row: rowNo, name: name || "", message });
      }
    }

    res.json({
      success: true,
      created,
      updated,
      skipped,
      errors,
      totalProcessed: products.length,
    });
  } catch (error) {
    console.error("CSV import failed:", error);
    res.status(500).json({
      message: "CSV import failed",
      error: error.message,
    });
  }
};

// ==================== SYNC INVENTORY FROM FISHBOWL ====================
const syncInventoryFromFishbowl = async (req, res) => {
  try {
    const singleId = req.params.id || req.body.productId || req.query.id;

    const where = singleId
      ? { id: parseInt(singleId, 10) }
      : {
          OR: [
            { sku: { not: null } },
            { fishbowlPartNumber: { not: null } },
          ],
        };

    const products = await prisma.product.findMany({
      where,
      select: { id: true, name: true, sku: true, fishbowlPartNumber: true, stock: true },
    });

    if (products.length === 0) {
      return res.status(404).json({ success: false, message: "No matching products found to sync." });
    }

    const partNumbers = products
      .map((p) => p.fishbowlPartNumber || p.sku)
      .filter(Boolean);

    // Fast batch query for all products at once using Fishbowl Available stock
    const invMap = await fishbowl.getInventoryForParts(partNumbers);

    const results = [];
    let updatedCount = 0;

    for (const prod of products) {
      const partNumber = (prod.fishbowlPartNumber || prod.sku)?.trim();
      if (!partNumber) continue;

      const inv = invMap.get(partNumber.toUpperCase());
      if (inv) {
        const liveQty = inv.available;
        if (liveQty !== prod.stock) {
          await prisma.product.update({
            where: { id: prod.id },
            data: { stock: liveQty },
          });
          results.push({
            id: prod.id,
            name: prod.name,
            partNumber,
            oldStock: prod.stock,
            newStock: liveQty,
            onHand: inv.onHand,
            allocated: inv.allocated,
            status: "UPDATED",
          });
          updatedCount++;
        } else {
          results.push({
            id: prod.id,
            name: prod.name,
            partNumber,
            stock: liveQty,
            onHand: inv.onHand,
            allocated: inv.allocated,
            status: "UP_TO_DATE",
          });
        }
      } else {
        results.push({
          id: prod.id,
          name: prod.name,
          partNumber,
          stock: prod.stock,
          status: "NOT_FOUND_IN_FB",
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: `Inventory sync complete. Updated ${updatedCount} product(s).`,
      totalChecked: products.length,
      updatedCount,
      results,
    });
  } catch (err) {
    console.error("Fishbowl inventory sync error:", err);
    return res.status(500).json({ success: false, message: "Failed to sync inventory from Fishbowl", error: err.message });
  }
};

const getFishbowlPartDetails = async (req, res) => {
  try {
    const { partNumber } = req.params;
    if (!partNumber || !partNumber.trim()) {
      return res.status(400).json({ success: false, message: "Part number / SKU is required" });
    }

    const cleanNum = partNumber.trim();
    const details = await fishbowl.getPartFullDetails(cleanNum);
    if (!details) {
      return res.status(404).json({
        success: false,
        message: `Part "${cleanNum}" not found in Fishbowl`,
      });
    }

    // Check if a product with this SKU or Fishbowl Part Number already exists in local DB
    const existing = await prisma.product.findFirst({
      where: {
        OR: [
          { sku: details.sku },
          { fishbowlPartNumber: details.sku },
        ],
      },
      select: { id: true, name: true, sku: true, stock: true },
    });

    return res.status(200).json({
      success: true,
      alreadyExists: Boolean(existing),
      existingProduct: existing || null,
      data: details,
    });
  } catch (err) {
    console.error("Fishbowl part lookup error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch part details from Fishbowl",
      error: err.message,
    });
  }
};

// ==================== PUBLIC POST PRODUCT SEARCH & RELATED ====================
// POST /api/products/search
// Public endpoint accepting { brand / brandName, model / modelName, product / productName / search, productType / type, color, page, limit }
const searchProductsPublic = async (req, res) => {
  try {
    const body = req.body || {};

    const rawBrand = body.brand ?? body.brandName ?? "";
    const rawModel = body.model ?? body.modelName ?? "";
    const rawProduct = body.product ?? body.productName ?? body.name ?? body.search ?? body.query ?? "";
    const rawSku = body.sku ?? "";
    const rawType = body.productType ?? body.type ?? body.typeName ?? "";
    const rawColor = body.color ?? "";

    const brandIdParam = body.brandId ? parseInt(body.brandId, 10) : null;
    const modelIdParam = body.modelId ? parseInt(body.modelId, 10) : null;
    const typeIdParam = body.typeId ? parseInt(body.typeId, 10) : null;

    const page = Math.max(1, parseInt(body.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(body.limit, 10) || 20));
    const includeRelated = body.includeRelated !== false;

    const brandStr = String(rawBrand || "").trim();
    const modelStr = String(rawModel || "").trim();
    const productStr = String(rawProduct || "").trim();
    const skuStr = String(rawSku || "").trim();
    const typeStr = String(rawType || "").trim();
    const colorStr = String(rawColor || "").trim();

    const baseHost = `${req.protocol}://${req.get("host")}`;
    const toImageUrl = (img) => {
      if (!img) return null;
      if (/^https?:\/\//i.test(img)) return img;
      const clean = String(img).replace(/^\/+/, "");
      return `${baseHost}/uploads/products/${clean}`;
    };

    const formatProduct = (p) => {
      const imgs = [p.imageOne, p.imageTwo, p.imageThree, p.imageFour]
        .filter(Boolean)
        .map(toImageUrl);
      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        sku: p.sku,
        color: p.color,
        regularPrice: p.regularPrice !== null ? Number(p.regularPrice) : null,
        salePrice: p.salePrice !== null ? Number(p.salePrice) : null,
        stock: p.stock,
        moqEnabled: p.moqEnabled,
        moqQuantity: p.moqQuantity,
        moqDiscountPercent: p.moqDiscountPercent !== null ? Number(p.moqDiscountPercent) : 0,
        moqPricingMode: p.moqPricingMode,
        mtoEnabled: p.mtoEnabled,
        mtoAlways: p.mtoAlways,
        mtoThreshold: p.mtoThreshold,
        mtoLeadTimeWeeks: p.mtoLeadTimeWeeks,
        mtoMoqQuantity: p.mtoMoqQuantity,
        mtoPrice: p.mtoPrice !== null ? Number(p.mtoPrice) : null,
        logoEligible: p.logoEligible,
        maxLogos: p.maxLogos,
        description: p.description,
        imageUrl: imgs[0] || null,
        images: imgs,
        brand: p.brand ? { id: p.brand.id, name: p.brand.name, slug: p.brand.slug } : null,
        model: p.model ? { id: p.model.id, name: p.model.name, slug: p.model.slug } : null,
        productType: p.productType ? { id: p.productType.id, name: p.productType.name } : null,
      };
    };

    const matchNameLoose = (candidate, target) => {
      const cLower = String(candidate || "").trim().toLowerCase();
      const tLower = String(target || "").trim().toLowerCase();
      if (!tLower) return true;
      if (cLower === tLower || cLower.includes(tLower)) return true;
      const cKey = looseKey(candidate);
      const tKey = looseKey(target);
      return Boolean(tKey) && (cKey === tKey || cKey.includes(tKey));
    };

    // 1. Resolve Brand IDs
    let matchedBrandIds = null;
    if (Number.isInteger(brandIdParam) && brandIdParam > 0) {
      matchedBrandIds = [brandIdParam];
    } else if (brandStr) {
      const allBrands = await prisma.brand.findMany({ select: { id: true, name: true, slug: true } });
      matchedBrandIds = allBrands
        .filter((b) => matchNameLoose(b.name, brandStr) || matchNameLoose(b.slug, brandStr))
        .map((b) => b.id);
    }

    // 2. Resolve Model IDs
    let matchedModelIds = null;
    if (Number.isInteger(modelIdParam) && modelIdParam > 0) {
      matchedModelIds = [modelIdParam];
    } else if (modelStr) {
      const modelWhere = matchedBrandIds && matchedBrandIds.length > 0 ? { brandId: { in: matchedBrandIds } } : {};
      const allModels = await prisma.model.findMany({
        where: modelWhere,
        select: { id: true, name: true, slug: true, brandId: true },
      });
      matchedModelIds = allModels
        .filter((m) => matchNameLoose(m.name, modelStr) || matchNameLoose(m.slug, modelStr))
        .map((m) => m.id);
    }

    // 3. Resolve ProductType IDs
    let matchedTypeIds = null;
    if (Number.isInteger(typeIdParam) && typeIdParam > 0) {
      matchedTypeIds = [typeIdParam];
    } else if (typeStr) {
      const allTypes = await prisma.productType.findMany({ select: { id: true, name: true } });
      matchedTypeIds = allTypes
        .filter((t) => matchNameLoose(t.name, typeStr))
        .map((t) => t.id);
    }

    // Build base Prisma WHERE clause
    const whereClauses = [];
    if (matchedBrandIds !== null) {
      if (matchedBrandIds.length === 0) {
        return res.status(200).json({
          success: true,
          count: 0,
          total: 0,
          page,
          limit,
          filtersApplied: {
            brand: brandStr || brandIdParam || null,
            model: modelStr || modelIdParam || null,
            productName: productStr || null,
            productType: typeStr || typeIdParam || null,
            color: colorStr || null,
            sku: skuStr || null,
          },
          products: [],
          relatedProducts: [],
        });
      }
      whereClauses.push({ brandId: { in: matchedBrandIds } });
    }

    if (matchedModelIds !== null) {
      if (matchedModelIds.length === 0) {
        // Model didn't match, but if brand matched, return brand products as related
        let fallbackRelated = [];
        if (includeRelated && matchedBrandIds && matchedBrandIds.length > 0) {
          const brandProds = await prisma.product.findMany({
            where: { brandId: { in: matchedBrandIds } },
            include: { brand: true, model: true, productType: true },
            orderBy: { createdAt: "desc" },
            take: 12,
          });
          fallbackRelated = brandProds.map(formatProduct);
        }
        return res.status(200).json({
          success: true,
          count: 0,
          total: 0,
          page,
          limit,
          filtersApplied: {
            brand: brandStr || brandIdParam || null,
            model: modelStr || modelIdParam || null,
            productName: productStr || null,
            productType: typeStr || typeIdParam || null,
            color: colorStr || null,
            sku: skuStr || null,
          },
          products: [],
          relatedProducts: fallbackRelated,
        });
      }
      whereClauses.push({ modelId: { in: matchedModelIds } });
    }

    if (matchedTypeIds !== null) {
      if (matchedTypeIds.length === 0) {
        return res.status(200).json({
          success: true,
          count: 0,
          total: 0,
          page,
          limit,
          filtersApplied: {
            brand: brandStr || brandIdParam || null,
            model: modelStr || modelIdParam || null,
            productName: productStr || null,
            productType: typeStr || typeIdParam || null,
            color: colorStr || null,
            sku: skuStr || null,
          },
          products: [],
          relatedProducts: [],
        });
      }
      whereClauses.push({ typeId: { in: matchedTypeIds } });
    }

    if (colorStr) {
      whereClauses.push({ color: { contains: colorStr } });
    }

    if (skuStr) {
      whereClauses.push({
        OR: [
          { sku: { contains: skuStr } },
          { fishbowlPartNumber: { contains: skuStr } },
        ],
      });
    }

    if (productStr) {
      const tokens = productStr.split(/\s+/).filter(Boolean);
      for (const token of tokens) {
        whereClauses.push({
          OR: [
            { name: { contains: token } },
            { sku: { contains: token } },
            { description: { contains: token } },
            { color: { contains: token } },
            { slug: { contains: token } },
            { productType: { name: { contains: token } } },
          ],
        });
      }
    }

    const where = whereClauses.length > 0 ? { AND: whereClauses } : {};

    const [total, matchedRows] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        include: { brand: true, model: true, productType: true },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const products = matchedRows.map(formatProduct);

    // 4. Related Products (same model / productType / brand, excluding already returned items)
    let relatedProducts = [];
    if (includeRelated) {
      const excludeIds = matchedRows.map((p) => p.id);
      const relatedOr = [];

      if (matchedRows.length > 0) {
        const modelIdsFromMatches = [...new Set(matchedRows.map((p) => p.modelId))];
        const typeIdsFromMatches = [...new Set(matchedRows.map((p) => p.typeId))];
        const brandIdsFromMatches = [...new Set(matchedRows.map((p) => p.brandId))];

        // Prioritize same model or same brand + product type
        if (modelIdsFromMatches.length > 0) {
          relatedOr.push({ modelId: { in: modelIdsFromMatches } });
        }
        if (brandIdsFromMatches.length > 0 && typeIdsFromMatches.length > 0) {
          relatedOr.push({
            AND: [
              { brandId: { in: brandIdsFromMatches } },
              { typeId: { in: typeIdsFromMatches } },
            ],
          });
        }
      } else {
        // No direct match for productName: fall back to matching model or brand
        if (matchedModelIds && matchedModelIds.length > 0) {
          relatedOr.push({ modelId: { in: matchedModelIds } });
        } else if (matchedBrandIds && matchedBrandIds.length > 0) {
          relatedOr.push({ brandId: { in: matchedBrandIds } });
        } else if (matchedTypeIds && matchedTypeIds.length > 0) {
          relatedOr.push({ typeId: { in: matchedTypeIds } });
        }
      }

      if (relatedOr.length > 0) {
        const relatedWhere = {
          ...(excludeIds.length > 0 ? { id: { notIn: excludeIds } } : {}),
          OR: relatedOr,
        };
        const relatedRows = await prisma.product.findMany({
          where: relatedWhere,
          include: { brand: true, model: true, productType: true },
          orderBy: { createdAt: "desc" },
          take: 12,
        });
        relatedProducts = relatedRows.map(formatProduct);
      }
    }

    return res.status(200).json({
      success: true,
      count: products.length,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      filtersApplied: {
        brand: brandStr || brandIdParam || null,
        model: modelStr || modelIdParam || null,
        productName: productStr || null,
        productType: typeStr || typeIdParam || null,
        color: colorStr || null,
        sku: skuStr || null,
      },
      products,
      relatedProducts,
    });
  } catch (error) {
    console.error("searchProductsPublic error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to search products",
      error: error.message,
    });
  }
};

// ==================== ADD / UPDATE MULTI-COLOR VARIANTS FOR EXISTING PRODUCT ====================
// POST /api/product/:id/color-variants
const addProductColorVariants = async (req, res) => {
  try {
    const productId = parseInt(req.params.id, 10);
    if (!Number.isInteger(productId)) {
      return res.status(400).json({ message: "Invalid product ID" });
    }

    const baseProduct = await prisma.product.findUnique({
      where: { id: productId },
    });
    if (!baseProduct) {
      return res.status(404).json({ message: "Product not found" });
    }

    const rawVariants = Array.isArray(req.body?.colorVariants)
      ? req.body.colorVariants
      : [];
    if (rawVariants.length === 0) {
      return res.status(400).json({ message: "Please provide at least one color variant" });
    }

    const slugify = (val) =>
      String(val || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

    const colorCode = (val) =>
      String(val || "")
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 4) || "CLR";

    const baseSlug = (baseProduct.slug || slugify(baseProduct.name))
      .replace(new RegExp(`-${slugify(baseProduct.color || "")}$`), "");
    const baseSku = baseProduct.sku
      ? baseProduct.sku.replace(new RegExp(`-${colorCode(baseProduct.color || "")}$`), "")
      : null;

    let createdCount = 0;
    let updatedCount = 0;

    for (const v of rawVariants) {
      const cleanColor = String(v?.color || "").trim();
      if (!cleanColor) continue;

      const existingSibling = await prisma.product.findFirst({
        where: {
          name: baseProduct.name,
          brandId: baseProduct.brandId,
          modelId: baseProduct.modelId,
          typeId: baseProduct.typeId,
          color: cleanColor,
        },
      });

      const vPrice =
        v.regularPrice !== undefined && v.regularPrice !== "" && v.regularPrice !== null && Number(v.regularPrice) > 0
          ? parseFloat(v.regularPrice)
          : Number(baseProduct.regularPrice);
      const vStock =
        v.stock !== undefined && v.stock !== "" && v.stock !== null
          ? parseInt(v.stock, 10)
          : Number(baseProduct.stock || 0);
      const vMtoAlways =
        v.mtoAlways !== undefined ? Boolean(v.mtoAlways) : Boolean(baseProduct.mtoAlways);
      const vMtoEnabled = vMtoAlways || Boolean(baseProduct.mtoEnabled);

      if (existingSibling) {
        const updated = await prisma.product.update({
          where: { id: existingSibling.id },
          data: {
            ...(v.sku ? { sku: String(v.sku).trim() } : {}),
            regularPrice: vPrice,
            stock: vStock,
            mtoAlways: vMtoAlways,
            mtoEnabled: vMtoEnabled,
          },
          include: { brand: { select: { name: true } }, model: { select: { name: true } }, productType: { select: { name: true } } },
        });
        updatedCount += 1;
        try {
          await fishbowl.syncProduct(updated);
        } catch (fbErr) {
          console.warn(`[Fishbowl Sync Warning] Variant ${updated.id} (${cleanColor}):`, fbErr.message);
        }
      } else {
        const candidateSlug = `${baseSlug}-${slugify(cleanColor)}`;
        const slugExists = await prisma.product.findUnique({ where: { slug: candidateSlug } });
        const finalSlug = slugExists ? `${candidateSlug}-${Date.now().toString().slice(-4)}` : candidateSlug;
        const finalSku = v.sku
          ? String(v.sku).trim()
          : baseSku
          ? `${baseSku}-${colorCode(cleanColor)}`
          : null;

        const created = await prisma.product.create({
          data: {
            name: baseProduct.name,
            sku: finalSku,
            regularPrice: vPrice,
            salePrice: baseProduct.salePrice,
            stock: vStock,
            moqEnabled: baseProduct.moqEnabled,
            moqQuantity: baseProduct.moqQuantity,
            moqDiscountPercent: baseProduct.moqDiscountPercent,
            moqPricingMode: baseProduct.moqPricingMode,
            mtoEnabled: vMtoEnabled,
            mtoAlways: vMtoAlways,
            mtoThreshold: baseProduct.mtoThreshold,
            mtoLeadTimeWeeks: baseProduct.mtoLeadTimeWeeks,
            mtoMoqQuantity: baseProduct.mtoMoqQuantity,
            mtoPrice: baseProduct.mtoPrice,
            logoEligible: baseProduct.logoEligible,
            maxLogos: baseProduct.maxLogos,
            color: cleanColor,
            brandId: baseProduct.brandId,
            modelId: baseProduct.modelId,
            typeId: baseProduct.typeId,
            weightLb: baseProduct.weightLb,
            lengthIn: baseProduct.lengthIn,
            widthIn: baseProduct.widthIn,
            heightIn: baseProduct.heightIn,
            description: baseProduct.description,
            seoTitle: baseProduct.seoTitle,
            seoDescription: baseProduct.seoDescription,
            seoKeywords: baseProduct.seoKeywords,
            slug: finalSlug,
            imageOne: baseProduct.imageOne,
            imgAltOne: baseProduct.imgAltOne,
            imageTwo: baseProduct.imageTwo,
            imgAltTwo: baseProduct.imgAltTwo,
            imageThree: baseProduct.imageThree,
            imgAltThree: baseProduct.imgAltThree,
            imageFour: baseProduct.imageFour,
            imgAltFour: baseProduct.imgAltFour,
          },
          include: { brand: { select: { name: true } }, model: { select: { name: true } }, productType: { select: { name: true } } },
        });
        createdCount += 1;

        try {
          const fbResult = await fishbowl.syncProduct(created);
          if (fbResult?.partNumber) {
            const fbStock = await fishbowl.getPartInventory(fbResult.partNumber);
            await prisma.product.update({
              where: { id: created.id },
              data: {
                fishbowlPartNumber: fbResult.partNumber,
                ...(fbStock !== null ? { stock: fbStock } : {}),
              },
            });
          }
        } catch (fbErr) {
          console.warn(`[Fishbowl Sync Warning] New variant ${created.id} (${cleanColor}):`, fbErr.message);
        }
      }
    }

    const colorVariants = await prisma.product.findMany({
      where: {
        name: baseProduct.name,
        brandId: baseProduct.brandId,
        modelId: baseProduct.modelId,
        typeId: baseProduct.typeId,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        sku: true,
        color: true,
        stock: true,
        regularPrice: true,
        salePrice: true,
        imageOne: true,
        mtoEnabled: true,
        mtoAlways: true,
      },
      orderBy: { id: "asc" },
    });

    return res.status(200).json({
      success: true,
      message: `Saved color variants (${createdCount} created, ${updatedCount} updated)`,
      createdCount,
      updatedCount,
      colorVariants,
    });
  } catch (error) {
    console.error("addProductColorVariants error:", error);
    return res.status(500).json({
      message: "Failed to save color variants",
      error: error.message,
    });
  }
};

module.exports = {
  importProductsFromCSV,
  createProduct,
  updateProduct,
  bulkDeleteProducts,
  getAllProductsPagination,
  getProductById,
  getProductBySlug,
  getLatestProducts,
  toggleProductStock,
  syncInventoryFromFishbowl,
  getFishbowlPartDetails,
  searchProductsPublic,
  addProductColorVariants,
};
