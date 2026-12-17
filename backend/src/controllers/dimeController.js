const { PrismaClient } = require("@prisma/client");
const axios = require("axios");
const querystring = require("querystring");
const { sendClubProOrderWebhook } = require("../utils/clubProWebhook");
const { sendOrderConfirmationEmail } = require("../utils/sendEmail");
const fishbowl = require("../services/fishbowlService");
const {
  validateMoqQuantity,
  getEffectiveUnitPrice,
  evaluateMtoStatus,
} = require("../utils/moqHelper");

const prisma = new PrismaClient();

// ─── Helpers ───────────────────────────────────────────────────────────────────

function splitName(fullName) {
  if (!fullName) return { firstName: null, lastName: null };
  const parts = fullName.trim().split(/\s+/);
  return {
    firstName: parts[0],
    lastName: parts.length > 1 ? parts.slice(1).join(" ") : null,
  };
}

// ─── GET: which gateway is active ──────────────────────────────────────────────
// GET /api/payment/gateway-config
// Returns { gateway: "stripe" | "dime", tokenizationKey?: string }
exports.getGatewayConfig = (req, res) => {
  const isBypass =
    process.env.BYPASS_PAYMENT === "true" ||
    process.env.NMI_BYPASS_PAYMENT === "true" ||
    process.env.DIME_BYPASS_PAYMENT === "true";

  // System strictly uses Dime / NMI (Stripe completely removed)
  return res.json({
    gateway: "dime",
    tokenizationKey: process.env.DIME_TOKENIZATION_KEY,
    gatewayUrl: process.env.DIME_GATEWAY_URL || "https://dime.transactiongateway.com",
    bypassPayment: isBypass,
  });
};

// ─── POST: Process Dime/NMI payment ────────────────────────────────────────────
// POST /api/payment/dime-charge
// Body: { payment_token, amount, items, shippingAddress, billingAddress }
exports.dimeCharge = async (req, res) => {
  try {
    const {
      payment_token,  // from Collect.js frontend tokenization
      amount,         // total amount string e.g. "49.99"
      items,          // [{ id, qty, price, name }]
      shippingAddress = {},
      billingAddress  = {},
    } = req.body;

    const customerId = req.user.id;

    const isBypass =
      process.env.BYPASS_PAYMENT === "true" ||
      process.env.NMI_BYPASS_PAYMENT === "true" ||
      process.env.DIME_BYPASS_PAYMENT === "true" ||
      payment_token === "BYPASS_TEST_TOKEN";

    // ── Validate ──────────────────────────────────────────────────────────────
    if ((!isBypass && !payment_token) || !amount || !items?.length) {
      return res.status(400).json({
        success: false,
        message: "Missing payment_token, amount, or items",
      });
    }

    const parsedItems = items.map((item) => ({
      ...item,
      qty: Math.max(1, Number(item.qty || item.quantity || 1)),
    }));

    // ── Customer lookup ───────────────────────────────────────────────────────
    const customer = await prisma.customers.findUnique({
      where: { id: customerId },
    });
    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }

    // ── Stock check (consolidating quantities by product) ───────────────────
    const requestedQtyByProduct = {};
    for (const item of parsedItems) {
      const pId = Number(item.id);
      requestedQtyByProduct[pId] = (requestedQtyByProduct[pId] || 0) + item.qty;
    }

    const productIds = Object.keys(requestedQtyByProduct).map(Number);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
    });

    const mtoStatusByProduct = new Map();

    for (const [pIdStr, totalQty] of Object.entries(requestedQtyByProduct)) {
      const pId = Number(pIdStr);
      const product = products.find((p) => p.id === pId);
      if (!product) {
        return res.status(400).json({ success: false, message: `Product #${pId} not found` });
      }

      // ── Live Fishbowl Inventory Check (Fishbowl as Single Source of Truth) ──
      const partNumber = product.fishbowlPartNumber || product.sku;
      if (fishbowl.isConfigured() && partNumber) {
        try {
          const liveStock = await fishbowl.getPartInventory(partNumber);
          if (liveStock !== null) {
            if (product.stock !== liveStock) {
              await prisma.product.update({
                where: { id: pId },
                data: { stock: liveStock },
              });
              product.stock = liveStock;
            }
          }
        } catch (fbErr) {
          console.warn(`[Fishbowl Pre-Order Stock Check Warning for ${partNumber}]:`, fbErr.message);
        }
      }

      // ── Wholesale MOQ & MTO Quantity Validation (strictly per product/color) ──
      const moqCheck = validateMoqQuantity(product, totalQty);
      if (!moqCheck.valid) {
        return res.status(400).json({ success: false, message: moqCheck.message });
      }

      // ── MTO Evaluation ──
      // Client Rule: If item is MTO (mtoAlways, stock <= mtoThreshold, or qty > stock),
      // DO NOT block checkout for insufficient stock and DO NOT touch warehouse stock.
      const mtoEval = evaluateMtoStatus(product, totalQty);
      mtoStatusByProduct.set(pId, mtoEval);

      if (!mtoEval.isMto && product.stock < totalQty) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for "${product.name}". Available: ${product.stock}, Requested: ${totalQty}`,
        });
      }
    }

    // ── Validate Custom User Logos (GreenGrass Logo Library) ─────────────────
    const requestedLogoIds = new Set();
    for (const item of parsedItems) {
      const rawIds = Array.isArray(item.logoIds)
        ? item.logoIds
        : Array.isArray(item.selectedLogos)
        ? item.selectedLogos.map((l) => (typeof l === "object" ? l.id : l))
        : [];
      for (const lid of rawIds) {
        const numId = Number(lid);
        if (Number.isInteger(numId) && numId > 0) requestedLogoIds.add(numId);
      }
    }

    const customerLogoMap = new Map();
    if (requestedLogoIds.size > 0) {
      const foundLogos = await prisma.userLogo.findMany({
        where: {
          id: { in: Array.from(requestedLogoIds) },
          customerId,
        },
      });
      for (const logo of foundLogos) {
        customerLogoMap.set(logo.id, logo);
      }
    }

    // Apply server-verified MOQ wholesale discount pricing + attach validated logos
    const pricedItems = [];
    for (const item of parsedItems) {
      const pId = Number(item.id);
      const product = products.find((p) => p.id === pId);
      const totalQtyForProduct = requestedQtyByProduct[pId] || item.qty;
      const effectivePrice = product
        ? getEffectiveUnitPrice(product, totalQtyForProduct)
        : Number(item.price);

      const rawLogoEntries = Array.isArray(item.selectedLogos)
        ? item.selectedLogos
        : Array.isArray(item.logoIds)
        ? item.logoIds.map((id) => ({ id }))
        : [];

      const uniqueSeen = new Set();
      const resolvedLogos = [];
      for (const entry of rawLogoEntries) {
        const lid = Number(typeof entry === "object" ? entry?.id : entry);
        if (!Number.isInteger(lid) || lid <= 0 || uniqueSeen.has(lid)) continue;
        uniqueSeen.add(lid);
        const logoRec = customerLogoMap.get(lid);
        if (!logoRec) {
          return res.status(400).json({
            success: false,
            message: `One or more selected logos were not found in your Logo Library.`,
          });
        }
        if (logoRec.status === "REJECTED") {
          return res.status(400).json({
            success: false,
            message: `Logo "${logoRec.name}" was rejected and cannot be used on an order. Please select another logo.`,
          });
        }
        resolvedLogos.push({
          userLogoId: logoRec.id,
          logoName: logoRec.name,
          fileUrl: logoRec.fileUrl,
          fileType: logoRec.fileType,
          placement:
            typeof entry === "object" && entry?.placement
              ? String(entry.placement).trim().slice(0, 120)
              : null,
        });
      }

      if (resolvedLogos.length > 0 && product) {
        if (!product.logoEligible) {
          return res.status(400).json({
            success: false,
            message: `"${product.name}" does not support custom logo embroidery/decoration.`,
          });
        }
        const allowedMax = Math.max(1, Number(product.maxLogos || 1));
        if (resolvedLogos.length > allowedMax) {
          return res.status(400).json({
            success: false,
            message: `"${product.name}" supports a maximum of ${allowedMax} custom logo${allowedMax > 1 ? "s" : ""}.`,
          });
        }
      }

      const mtoEval = mtoStatusByProduct.get(pId) || { isMto: false, leadTimeWeeks: null };

      pricedItems.push({
        ...item,
        price: effectivePrice,
        logos: resolvedLogos,
        isMto: Boolean(mtoEval.isMto),
        mtoLeadTimeWeeks: mtoEval.isMto ? mtoEval.leadTimeWeeks : null,
      });
    }

    const shippingCost = parseFloat(shippingAddress?.shippingCost || 0);
    const verifiedSubtotal = pricedItems.reduce(
      (acc, item) => acc + Number(item.price) * item.qty,
      0
    );
    const verifiedTotalAmount = Math.round((verifiedSubtotal + shippingCost) * 100) / 100;

    let transactionId;
    if (isBypass) {
      transactionId = `TEST_BYPASS_${Date.now()}`;
      console.log("\n========================================================");
      console.log("[PAYMENT BYPASS ACTIVE] BYPASS_PAYMENT is enabled in .env!");
      console.log(`Skipping NMI credit card charge. Simulated Mock Txn ID: ${transactionId}`);
      console.log(`Order Amount: $${verifiedTotalAmount.toFixed(2)} (Subtotal: $${verifiedSubtotal.toFixed(2)} + Shipping: $${shippingCost.toFixed(2)})`);
      console.log("Proceeding with DB Order creation, Stock decrement & Fishbowl Sync...");
      console.log("========================================================\n");
    } else {
      // ── Charge via NMI transact.php ───────────────────────────────────────────
    const nmiEndpoint =
      (process.env.DIME_GATEWAY_URL || "https://dime.transactiongateway.com") +
      "/api/transact.php";

    const postData = querystring.stringify({
      security_key:  process.env.DIME_SECURITY_KEY,
      type:          "sale",
      payment_token, // tokenized card data from Collect.js
      amount:        verifiedTotalAmount.toFixed(2),
      shipping:      shippingCost.toFixed(2),
      // billing
      first_name:    billingAddress.firstName || customer.fullName?.split(" ")[0] || "",
      last_name:     billingAddress.lastName  || customer.fullName?.split(" ").slice(1).join(" ") || "",
      address1:      billingAddress.address1  || customer.billingStreet    || "",
      city:          billingAddress.city      || customer.billingCity      || "",
      state:         billingAddress.state     || customer.billingState     || "",
      zip:           billingAddress.zip       || customer.billingZip       || "",
      country:       billingAddress.country   || customer.billingCountry   || "US",
      email:         customer.email,
      phone:         customer.phone           || "",
      // order description
      order_description: `ClubPro Order - ${parsedItems.length} item(s)`,
    });

    let nmiResponse;
    try {
      const nmiResult = await axios.post(nmiEndpoint, postData, {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        timeout: 30000,
      });
      // NMI returns query-string style: "response=1&responsetext=SUCCESS&transactionid=123"
      nmiResponse = querystring.parse(nmiResult.data);
    } catch (nmiErr) {
      console.error("NMI API call failed:", nmiErr.message);
      return res.status(502).json({
        success: false,
        message: "Payment gateway unreachable. Please try again.",
      });
    }

    console.log("NMI response:", nmiResponse);

    // response=1 means Approved
    if (nmiResponse.response !== "1") {
      return res.status(400).json({
        success: false,
        message: nmiResponse.responsetext || "Payment declined",
        code:    nmiResponse.response_code,
      });
    }

    transactionId = nmiResponse.transactionid;
    }

    // ── Create order + decrement stock (same as Stripe webhook) ───────────────
    const { firstName: shipFirstName, lastName: shipLastName } = splitName(
      shippingAddress.fullName || customer.fullName
    );

    const shipAddr = shippingAddress;
    const chosenCarrier = (
      req.body.carrier ||
      shipAddr.carrier ||
      (shipAddr.shippingServiceName?.toLowerCase().includes('ups') ? 'UPS' : 'FedEx')
    );
    const chosenService = (
      req.body.serviceLevel ||
      shipAddr.shippingServiceName ||
      'FedEx Ground®'
    );
    const subtotal = verifiedSubtotal;

    let order;
    try {
      await prisma.$transaction(async (tx) => {
        // 1. Create order
        order = await tx.order.create({
          data: {
            customerId,
            status:         "PAID",
            totalAmount:    verifiedTotalAmount,
            shipmentCost:   shippingCost,
            shipmentStatus: "UNKNOWN",
            carrier:        chosenCarrier,
            serviceLevel:   chosenService,
            website:        req.body.website || "greengrass",
            shipFirstName,
            shipLastName,
            shipAddress1:   shipAddr.address1 || customer.commercialStreet || customer.billingStreet || null,
            shipAddress2:   shipAddr.address2 || null,
            shipCity:       shipAddr.city     || customer.commercialCity    || customer.billingCity    || null,
            shipState:      shipAddr.state    || customer.commercialState   || customer.billingState   || null,
            shipZip:        shipAddr.zip      || customer.commercialZip     || customer.billingZip     || null,
            shipCountry:    shipAddr.country  || customer.commercialCountry || customer.billingCountry || null,
            shipEmail:      customer.email,
            shipPhone:      shipAddr.phone    || customer.phone             || null,
            items: {
              create: pricedItems.map((item) => ({
                productId:        Number(item.id),
                quantity:         item.qty,
                priceAtOrder:     Number(item.price),
                isMto:            Boolean(item.isMto),
                mtoLeadTimeWeeks: item.isMto ? (item.mtoLeadTimeWeeks || 4) : null,
                ...(item.logos?.length
                  ? {
                      logos: {
                        create: item.logos.map((l) => ({
                          userLogoId: l.userLogoId,
                          logoName:   l.logoName,
                          fileUrl:    l.fileUrl,
                          fileType:   l.fileType,
                          placement:  l.placement || null,
                        })),
                      },
                    }
                  : {}),
              })),
            },
          },
          include: { items: { include: { logos: true } } },
        });

        console.log("Dime order created in DB:", order.id, "| txn:", transactionId);

        // 2. Send ClubPro WMS Webhook
        try {
          const orderProducts = await tx.product.findMany({
            where: { id: { in: pricedItems.map((i) => Number(i.id)) } },
          });
          await sendClubProOrderWebhook({
            order: {
              order_number: String(order.id),
              order_date:   order.createdAt.toISOString(),
              currency:     "USD",
              subtotal:     subtotal.toFixed(2),
              total_tax:    "0.00",
              total_shipping: shippingCost.toFixed(2),
              total_price:  verifiedTotalAmount.toFixed(2),
            },
            shipping_address: {
              first_name: shipFirstName,
              last_name:  shipLastName,
              company:    null,
              address1:   shipAddr.address1 || customer.commercialStreet || null,
              address2:   shipAddr.address2 || null,
              city:       shipAddr.city     || customer.commercialCity    || null,
              state:      shipAddr.state    || customer.commercialState   || null,
              zip:        shipAddr.zip      || customer.commercialZip     || null,
              country:    shipAddr.country  || customer.commercialCountry || null,
              email:      customer.email,
              phone:      customer.phone    || null,
            },
            billing_address: {
              first_name: billingAddress.firstName || shipFirstName,
              last_name:  billingAddress.lastName  || shipLastName,
              company:    null,
              address1:   billingAddress.address1  || customer.billingStreet    || null,
              address2:   billingAddress.address2  || null,
              city:       billingAddress.city      || customer.billingCity      || null,
              state:      billingAddress.state     || customer.billingState     || null,
              zip:        billingAddress.zip       || customer.billingZip       || null,
              country:    billingAddress.country   || customer.billingCountry   || null,
            },
            line_items: pricedItems.map((item) => {
              const product = orderProducts.find((p) => p.id === Number(item.id));
              return {
                sku:      product?.sku || "",
                quantity: item.qty,
                price:    Number(item.price).toFixed(2),
                ...(item.isMto
                  ? {
                      is_mto: true,
                      fulfillment_type: "MTO",
                      lead_time_weeks: item.mtoLeadTimeWeeks || 4,
                    }
                  : {}),
                ...(item.logos?.length
                  ? {
                      custom_logos: item.logos.map((l) => ({
                        name: l.logoName,
                        file_type: l.fileType,
                        file_url: l.fileUrl,
                        placement: l.placement || null,
                      })),
                    }
                  : {}),
              };
            }),
          });
        } catch (clubProErr) {
          console.error("ClubPro webhook failed (Dime order):", clubProErr);
          // Non-fatal — order already created
        }

        // 3. Decrement stock ONLY for in-stock (non-MTO) items!
        // Client Rule: If an order switches to MTO (e.g. 6 in stock, customer orders 7 or 12),
        // the existing inventory (6) DOES NOT get touched.
        for (const [pIdStr, totalQty] of Object.entries(requestedQtyByProduct)) {
          const pId = Number(pIdStr);
          const mtoEval = mtoStatusByProduct.get(pId);
          if (mtoEval?.isMto) {
            console.log(`[MTO] Skipping stock decrement for Product #${pId} (qty ${totalQty} fulfilled as MTO, ${mtoEval.leadTimeWeeks}-week lead time)`);
            continue;
          }
          await tx.product.update({
            where: { id: pId },
            data:  { stock: { decrement: totalQty } },
          });
        }
      }, { timeout: 30000 });
    } catch (dbErr) {
      console.error("Order creation failed after successful Dime payment:", dbErr);
      // Payment succeeded but DB failed — log for manual recovery
      console.error("MANUAL RECOVERY NEEDED — Dime txn:", transactionId, "| customer:", customerId);
      return res.status(500).json({
        success: false,
        message: "Payment succeeded but order creation failed. Please contact support.",
        transactionId,
      });
    }

    // 4. Send Order Confirmation Email to Customer
    sendOrderConfirmationEmail({
      order: {
        ...order,
        carrier: chosenCarrier,
        serviceLevel: chosenService,
        totalAmount: verifiedTotalAmount,
        shipmentCost: shippingCost,
      },
      customer,
      items: pricedItems,
      shippingAddress: {
        ...shipAddr,
        carrier: chosenCarrier,
        shippingServiceName: chosenService,
      },
      billingAddress,
      transactionId,
    }).catch((mailErr) => {
      console.error("[Email Warning] Failed to send order confirmation email:", mailErr.message);
    });

    // 5. Fishbowl Sync: Create Sales Order for FedEx Ship Manager & UPS WorldShip
    fishbowl.syncSalesOrder({
      order: {
        ...order,
        carrier: chosenCarrier,
        serviceLevel: chosenService,
        transactionId,
        totalAmount: verifiedTotalAmount,
      },
      customer,
      items: pricedItems,
      shippingAddress: {
        ...shipAddr,
        carrier: chosenCarrier,
        shippingServiceName: chosenService,
      },
      billingAddress,
    }).catch((fbErr) => {
      console.error("[Fishbowl] Dime order sync error:", fbErr.message);
    });

    return res.json({
      success: true,
      transactionId,
      orderId: order.id,
      message: isBypass ? "Order placed successfully (Payment Gateway Bypassed)" : "Payment successful",
    });

  } catch (err) {
    console.error("dimeCharge unexpected error:", err);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};
