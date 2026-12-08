const axios = require("axios");
const crypto = require("crypto");

// Sends the finalized order payload to ClubPro's (Larimar Logistics WMS) webhook,
// signed with HMAC-SHA256 as agreed with the client.
async function sendOrderWebhook(payload, brand = "ClubPro") {
  const isCartCover = brand === "Cart Covers";
  const url = isCartCover
    ? (process.env.CART_COVER_WEBHOOK_URL || process.env.CLUBPRO_WEBHOOK_URL)
    : process.env.CLUBPRO_WEBHOOK_URL;
  const secret = isCartCover
    ? (process.env.CART_COVER_WEBHOOK_SECRET || process.env.CLUBPRO_WEBHOOK_SECRET)
    : process.env.CLUBPRO_WEBHOOK_SECRET;

  console.log(`\n========== [${brand.toUpperCase()} WEBHOOK] Sending order ==========`);

  if (!url || !secret) {
    console.error(`[${brand} Webhook] Skipped: middleware URL/secret missing in .env`);
    return;
  }

  // Sign the exact same string we send as the body
  const rawBody = JSON.stringify(payload);
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");

  console.log("URL:", url);
  console.log("Payload:\n", JSON.stringify(payload, null, 2));
  console.log("x-clubpro-timestamp:", timestamp);
  console.log("x-clubpro-signature:", signature);

  try {
    const res = await axios.post(url, rawBody, {
      headers: {
        "Content-Type": "application/json",
        "x-clubpro-signature": signature,
        "x-clubpro-timestamp": timestamp,
      },
    });
    console.log("[ClubPro Webhook] Response:", res.status, JSON.stringify(res.data));
  } catch (err) {
    console.error(
      "[ClubPro Webhook] Failed:",
      err.response?.status,
      err.response?.data || err.message
    );
  }

  console.log(`========== [${brand.toUpperCase()} WEBHOOK] End ==========`);
}

async function sendClubProOrderWebhook(payload) {
  return sendOrderWebhook(payload, "ClubPro");
}

async function sendCartCoverOrderWebhook(payload) {
  return sendOrderWebhook({
    brand: "Cart Covers",
    source: "cartcover",
    ...payload,
  }, "Cart Covers");
}

module.exports = { sendClubProOrderWebhook, sendCartCoverOrderWebhook };
