const crypto = require("crypto");
const { PrismaClient } = require("@prisma/client");
const fishbowl = require("../services/fishbowlService");
const { sendOrderShippedEmail, sendOrderDeliveredEmail } = require("../utils/sendEmail");

const prisma = new PrismaClient();

/**
 * Verifies the HMAC-SHA256 signature sent by Larimar Logistics middleware.
 * Uses the same shared CLUBPRO_WEBHOOK_SECRET and `x-clubpro-signature` header
 * convention as outbound orders in utils/clubProWebhook.js.
 */
function verifyLarimarSignature(req) {
  const secret = process.env.CLUBPRO_WEBHOOK_SECRET;
  const signature = req.get("x-clubpro-signature") || req.get("x-larimar-signature");
  const requireSignature = String(process.env.LARIMAR_WEBHOOK_REQUIRE_SIGNATURE || "false").toLowerCase() === "true";

  if (!signature) {
    if (requireSignature) {
      return { valid: false, reason: "Missing x-clubpro-signature header" };
    }
    console.warn("[Larimar Webhook] No signature header received (allowed while LARIMAR_WEBHOOK_REQUIRE_SIGNATURE != true)");
    return { valid: true, verified: false };
  }

  if (!secret) {
    console.warn("[Larimar Webhook] CLUBPRO_WEBHOOK_SECRET not set in .env; cannot verify signature");
    return { valid: !requireSignature, verified: false };
  }

  const rawBody = req.rawBody ? req.rawBody.toString("utf8") : JSON.stringify(req.body || {});
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const provided = String(signature).replace(/^sha256=/i, "").trim().toLowerCase();

  try {
    const a = Buffer.from(expected, "hex");
    const b = Buffer.from(provided, "hex");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { valid: false, reason: "Invalid HMAC-SHA256 signature" };
    }
    return { valid: true, verified: true };
  } catch {
    return { valid: false, reason: "Malformed signature header" };
  }
}

/**
 * Extracts and deduplicates tracking numbers from single or multi-package payloads.
 */
function extractTrackingNumbers(body = {}) {
  const collected = [];
  const pushClean = (val) => {
    if (!val) return;
    if (Array.isArray(val)) {
      val.forEach(pushClean);
      return;
    }
    String(val)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((t) => {
        if (!collected.includes(t)) collected.push(t);
      });
  };

  pushClean(body.tracking_numbers);
  pushClean(body.trackingNumbers);
  pushClean(body.tracking_number);
  pushClean(body.trackingNumber);
  return collected;
}

/**
 * Normalizes carrier name (FedEx / UPS) from explicit value or tracking number prefix.
 */
function detectCarrier(rawCarrier, trackingNumbers = []) {
  const c = String(rawCarrier || "").trim();
  if (c.toLowerCase().includes("ups")) return "UPS";
  if (c.toLowerCase().includes("fedex")) return "FedEx";
  if (trackingNumbers.some((t) => t.toUpperCase().startsWith("1Z"))) return "UPS";
  return c || "FedEx";
}

/**
 * Dedicated Larimar Logistics (DR Warehouse) Tracking & Status Webhook
 * POST /api/orders/webhook/larimar-tracking
 *
 * Keeps Larimar DR tracking cleanly separated from NY/Fishbowl FedEx Ship Manager tracking,
 * while automatically combining/syncing tracking numbers with Fishbowl ERP and preventing
 * overwrite on split (NY + DR) shipments.
 *
 * Supported statuses:
 *  - "received": Order accepted into Larimar WMS (updates shipmentStatus only; no customer email)
 *  - "shipped":  Order shipped by Larimar (merges tracking numbers, syncs to Fishbowl, emails customer)
 *  - "delivered": Order delivered (updates status & sends delivery email)
 */
exports.handleLarimarTrackingWebhook = async (req, res) => {
  try {
    console.log("\n========== [LARIMAR TRACKING WEBHOOK] Incoming ==========");
    console.log("Payload:", JSON.stringify(req.body, null, 2));

    // 1. Verify HMAC-SHA256 signature if present (or required)
    const sigCheck = verifyLarimarSignature(req);
    if (!sigCheck.valid) {
      console.error("[Larimar Webhook] Signature rejected:", sigCheck.reason);
      return res.status(401).json({ success: false, message: sigCheck.reason });
    }

    const body = req.body || {};
    const rawOrderId =
      body.order_number ??
      body.orderNumber ??
      body.order_id ??
      body.orderId ??
      body.id;

    if (!rawOrderId) {
      return res.status(400).json({
        success: false,
        message: "order_number is required",
      });
    }

    const rawStatus = String(body.status || "shipped").trim().toLowerCase();
    const shipmentConfirmation = String(
      body.shipment_confirmation || body.shipmentConfirmation || ""
    ).trim();
    const shipDate = body.ship_date || body.shipDate || body.timestamp || null;
    const incomingTracking = extractTrackingNumbers(body);

    // 1b. Dry-run / Connectivity Test Mode (e.g., order_number: "test-order")
    // Validates HMAC signature & payload schema and returns the exact response format
    // without touching the live database, Fishbowl ERP, or customer emails.
    const isTestOrder =
      /^test[-_]/i.test(String(rawOrderId).trim()) ||
      String(rawOrderId).trim().toLowerCase() === "test";

    if (isTestOrder) {
      if (!["received", "accepted", "shipped", "delivered"].includes(rawStatus)) {
        return res.status(400).json({
          success: false,
          testMode: true,
          message: `Unsupported status "${body.status}". Expected "received", "shipped", or "delivered".`,
        });
      }

      if ((rawStatus === "shipped" || rawStatus === "delivered") && incomingTracking.length === 0) {
        return res.status(400).json({
          success: false,
          testMode: true,
          message: "tracking_number or tracking_numbers is required when status is shipped/delivered",
        });
      }

      const detectedCarrier = detectCarrier(body.carrier, incomingTracking);
      const trackingUrls = incomingTracking.map((trk) => ({
        tracking_number: trk,
        url:
          detectedCarrier.toUpperCase() === "UPS" || trk.toUpperCase().startsWith("1Z")
            ? `https://www.ups.com/track?tracknum=${trk}`
            : `https://www.fedex.com/fedextrack/?trknbr=${trk}`,
      }));

      console.log(
        `[Larimar Webhook] Dry-run test accepted for "${rawOrderId}" (status: ${rawStatus}, sigVerified: ${sigCheck.verified})`
      );
      console.log("========== [LARIMAR TRACKING WEBHOOK] End ==========\n");

      return res.status(200).json({
        success: true,
        testMode: true,
        source: "larimar",
        signatureVerified: sigCheck.verified,
        order_number: String(rawOrderId),
        status: rawStatus,
        carrier: rawStatus === "received" || rawStatus === "accepted" ? null : detectedCarrier,
        shipment_confirmation: shipmentConfirmation || null,
        ship_date: shipDate,
        tracking_numbers: incomingTracking,
        tracking_urls: trackingUrls,
        message: `Test webhook for "${rawOrderId}" received and validated successfully (dry-run — no DB, Fishbowl, or email changes made).`,
      });
    }

    // 2. Find matching Order in Prisma DB (supports "102", "#102", "#102-DR", etc.)
    const numericMatch = String(rawOrderId).match(/\d+/);
    const numericId = numericMatch ? parseInt(numericMatch[0], 10) : null;
    const soNumber = String(rawOrderId).startsWith("#")
      ? String(rawOrderId).trim()
      : numericId
      ? `#${numericId}`
      : String(rawOrderId).trim();

    const order = await prisma.order.findFirst({
      where: {
        OR: [
          ...(numericId ? [{ id: numericId }] : []),
          { fishbowlSalesOrderNumber: soNumber },
          { fishbowlSalesOrderNumber: { contains: soNumber } },
        ],
      },
      include: {
        customer: true,
        items: {
          include: { product: true },
        },
      },
    });

    if (!order) {
      console.warn(`[Larimar Webhook] Order not found for identifier: ${rawOrderId}`);
      return res.status(404).json({
        success: false,
        message: `Order not found for order_number: ${rawOrderId}`,
      });
    }

    // 3. Handle "received" status (Order accepted into Larimar WMS)
    if (rawStatus === "received" || rawStatus === "accepted") {
      // Do not downgrade an order that is already SHIPPED or DELIVERED
      const nextShipmentStatus =
        order.status === "SHIPPED" || order.status === "DELIVERED"
          ? order.shipmentStatus
          : "RECEIVED_BY_LARIMAR";

      const updatedOrder = await prisma.order.update({
        where: { id: order.id },
        data: {
          shipmentStatus: nextShipmentStatus,
        },
      });

      console.log(`[Larimar Webhook] Order #${order.id} marked ${nextShipmentStatus} (WMS accepted).`);
      console.log("========== [LARIMAR TRACKING WEBHOOK] End ==========\n");

      return res.status(200).json({
        success: true,
        source: "larimar",
        order_number: String(order.id),
        status: "received",
        shipmentStatus: updatedOrder.shipmentStatus,
        message: `Order #${order.id} marked as received by Larimar WMS.`,
      });
    }

    // 4. Handle "shipped" / "delivered" status
    if (rawStatus !== "shipped" && rawStatus !== "delivered") {
      return res.status(400).json({
        success: false,
        message: `Unsupported status "${body.status}". Expected "received", "shipped", or "delivered".`,
      });
    }

    if (incomingTracking.length === 0) {
      return res.status(400).json({
        success: false,
        message: "tracking_number or tracking_numbers is required when status is shipped/delivered",
      });
    }

    const detectedCarrier = detectCarrier(body.carrier, incomingTracking);
    const targetOrderStatus = rawStatus === "delivered" ? "DELIVERED" : "SHIPPED";

    // Merge with any existing tracking numbers (preserves NY Fishbowl tracking on split NY+DR orders!)
    const existingTracking = order.trackingNumber
      ? String(order.trackingNumber)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    const newTrackingOnly = incomingTracking.filter((t) => !existingTracking.includes(t));
    const mergedTrackingList = [...existingTracking, ...newTrackingOnly];
    const mergedTrackingStr = mergedTrackingList.join(", ");

    // Idempotency check: prevent duplicate customer emails if Larimar retries the same webhook
    const isDuplicate =
      order.status === targetOrderStatus &&
      newTrackingOnly.length === 0 &&
      existingTracking.length > 0;

    if (isDuplicate) {
      console.log(
        `[Larimar Webhook] Duplicate ${targetOrderStatus} event ignored for Order #${order.id} (tracking already recorded: ${mergedTrackingStr}).`
      );
      console.log("========== [LARIMAR TRACKING WEBHOOK] End ==========\n");
      return res.status(200).json({
        success: true,
        duplicate: true,
        source: "larimar",
        order_number: String(order.id),
        status: rawStatus,
        tracking_numbers: mergedTrackingList,
        message: "Tracking update already processed.",
      });
    }

    // Update Order in Website / Admin Database
    const updatedOrder = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: targetOrderStatus,
        shipmentStatus: targetOrderStatus,
        trackingNumber: mergedTrackingStr,
        carrier: detectedCarrier,
      },
      include: {
        customer: true,
        items: {
          include: { product: true },
        },
      },
    });

    console.log(
      `[Larimar Webhook] Order #${order.id} updated to ${targetOrderStatus} | Carrier: ${detectedCarrier} | Tracking: ${mergedTrackingStr}`
    );

    // 5. Combine with Fishbowl ERP: record Larimar's tracking & complete DR shipment in Fishbowl
    let fishbowlSync = { synced: false, skipped: true };
    if (fishbowl.isConfigured()) {
      const fbSoList = (order.fishbowlSalesOrderNumber || `#${order.id}`)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      fishbowlSync = await fishbowl.recordLarimarShipmentInFishbowl({
        orderNumber: order.id,
        salesOrderNumbers: fbSoList,
        trackingNumbers: incomingTracking,
        carrier: detectedCarrier,
        shipmentConfirmation,
        shipDate,
      });
    }

    // 6. Send customer shipping/delivery confirmation email (with all tracking links)
    const recipientEmail = updatedOrder.shipEmail || updatedOrder.customer?.email;
    const sendEmail = body.sendEmailNotification !== false;
    let emailDispatched = false;

    if (sendEmail && recipientEmail) {
      emailDispatched = true;
      const emailPayload = {
        order: updatedOrder,
        trackingNumber: mergedTrackingStr,
        carrier: detectedCarrier,
      };

      const emailPromise =
        targetOrderStatus === "DELIVERED"
          ? sendOrderDeliveredEmail(emailPayload)
          : sendOrderShippedEmail(emailPayload);

      emailPromise.catch((mailErr) => {
        console.error(
          `[Larimar Webhook] Failed to send ${targetOrderStatus} email to ${recipientEmail}:`,
          mailErr.message
        );
      });
    }

    const trackingUrls = mergedTrackingList.map((trk) => ({
      tracking_number: trk,
      url:
        detectedCarrier.toUpperCase() === "UPS" || trk.toUpperCase().startsWith("1Z")
          ? `https://www.ups.com/track?tracknum=${trk}`
          : `https://www.fedex.com/fedextrack/?trknbr=${trk}`,
    }));

    console.log("========== [LARIMAR TRACKING WEBHOOK] End ==========\n");

    return res.status(200).json({
      success: true,
      source: "larimar",
      signatureVerified: sigCheck.verified,
      order_number: String(order.id),
      status: rawStatus,
      carrier: detectedCarrier,
      shipment_confirmation: shipmentConfirmation || null,
      ship_date: shipDate,
      tracking_numbers: mergedTrackingList,
      tracking_urls: trackingUrls,
      emailDispatched,
      fishbowlSync,
      message: `Order #${order.id} updated to ${targetOrderStatus} via Larimar webhook.`,
    });
  } catch (err) {
    console.error("[Larimar Tracking Webhook Error]:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to process Larimar tracking webhook",
      error: err.message,
    });
  }
};
