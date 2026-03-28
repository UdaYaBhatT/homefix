/**
 * HomeFix — WhatsApp Bot Server
 * 
 * Uses whatsapp-web.js to send messages FROM your personal WhatsApp number
 * TO any provider's number dynamically.
 * 
 * HOW TO RUN:
 *   1. npm install
 *   2. npm start
 *   3. Scan the QR code that appears in terminal with your WhatsApp
 *   4. Bot is ready — keep this running alongside your Next.js app
 */

require("dotenv").config();

const { Client, LocalAuth } = require("whatsapp-web.js");
const qrcode  = require("qrcode-terminal");
const express = require("express");

const app        = express();
const PORT       = process.env.PORT       || 3001;
const BOT_SECRET = process.env.BOT_SECRET || "homefix_bot_secret_123";
const DEFAULT_CC = process.env.DEFAULT_COUNTRY_CODE || "977"; // Nepal

app.use(express.json());

// ── Phone number normaliser ────────────────────────────────────────────────
// Converts any phone format to WhatsApp chat ID format (no + sign)
// Examples:
//   "9841234567"     → "9779841234567"   (Nepal local)
//   "+9779841234567" → "9779841234567"   (already has country code)
//   "9779841234567"  → "9779841234567"   (already correct)

function normalisePhone(raw, countryCode = DEFAULT_CC) {
  if (!raw) return "";
  let cleaned = raw.replace(/[\s\-().+]/g, "");
  if (cleaned.startsWith("00"))           return cleaned.slice(2);
  if (cleaned.startsWith("0"))            return `${countryCode}${cleaned.slice(1)}`;
  if (!cleaned.startsWith(countryCode))   return `${countryCode}${cleaned}`;
  return cleaned;
}

// ── WhatsApp client ────────────────────────────────────────────────────────

let clientReady = false;

const client = new Client({
  authStrategy: new LocalAuth({ dataPath: "./.wwebjs_auth" }),
  puppeteer: {
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-accelerated-2d-canvas",
      "--no-first-run",
      "--disable-gpu",
    ],
  },
});

// First run: QR code appears in terminal — scan with your phone once
client.on("qr", (qr) => {
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📱  SCAN THIS QR CODE WITH YOUR WHATSAPP:");
  console.log("    WhatsApp → Linked Devices → Link a Device");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
  qrcode.generate(qr, { small: true });
  console.log("\n(QR code expires in ~20 seconds — restart if expired)\n");
});

// Fires once QR is scanned and session is established
client.on("authenticated", () => {
  console.log("🔐 WhatsApp authenticated successfully!");
});

// Fires when WhatsApp is fully ready to send messages
client.on("ready", () => {
  clientReady = true;
  const info = client.info;
  console.log("\n✅ WhatsApp bot is READY!");
  console.log(`📞 Logged in as: ${info.pushname} (${info.wid.user})`);
  console.log(`🚀 Bot server running at http://localhost:${PORT}\n`);
});

// Auto-reconnect if disconnected
client.on("disconnected", (reason) => {
  clientReady = false;
  console.warn(`⚠️  WhatsApp disconnected: ${reason}`);
  console.log("🔄 Attempting to reconnect in 5 seconds...");
  setTimeout(() => {
    client.initialize().catch(err => {
      console.error("Reconnect failed:", err.message);
    });
  }, 5000);
});

client.on("auth_failure", (msg) => {
  clientReady = false;
  console.error("❌ Auth failed:", msg);
  console.log("💡 Delete the .wwebjs_auth folder and restart to re-scan QR.");
});

// Start the WhatsApp client
console.log("🔄 Starting WhatsApp client...");
client.initialize();

// ── Auth middleware ────────────────────────────────────────────────────────
// Ensures only your Next.js server can use this bot

function requireSecret(req, res, next) {
  const token = req.headers["x-bot-secret"] || req.body.secret;
  if (token !== BOT_SECRET) {
    console.warn(`[AUTH] Rejected request — wrong secret from ${req.ip}`);
    return res.status(401).json({ success: false, error: "Unauthorized" });
  }
  next();
}

// ── Health check ───────────────────────────────────────────────────────────
// Visit http://localhost:3001/health to check bot status

app.get("/health", (req, res) => {
  res.json({
    status:  clientReady ? "ready" : "not_ready",
    message: clientReady
      ? `✅ Bot online — logged in as ${client.info?.pushname || "unknown"}`
      : "⏳ WhatsApp not connected yet — scan QR code in terminal",
  });
});

// ── Send message endpoint ──────────────────────────────────────────────────
// Called by Next.js API route /api/notify-provider
// 
// Request body:
//   {
//     "toPhone":  "9841234567",        ← provider's number (any format)
//     "message":  "🔔 New Booking..."  ← the WhatsApp message text
//   }
//
// The phone number changes dynamically with every request — nothing hardcoded.

app.post("/send", requireSecret, async (req, res) => {
  if (!clientReady) {
    return res.status(503).json({
      success: false,
      error:   "WhatsApp bot not ready. Check terminal and scan QR code if needed.",
    });
  }

  const { toPhone, message } = req.body;

  if (!toPhone || !message) {
    return res.status(400).json({
      success: false,
      error:   "Both toPhone and message are required.",
    });
  }

  try {
    // Normalise phone to WhatsApp chat ID
    const normalised = normalisePhone(String(toPhone));
    const chatId     = `${normalised}@c.us`;

    console.log(`📤 Sending WhatsApp to ${chatId}...`);
    console.log(`   Preview: ${message.split("\n")[0]}`);

    const msg = await client.sendMessage(chatId, message);

    console.log(`✅ Delivered! Message ID: ${msg.id.id}`);
    res.json({ success: true, messageId: msg.id.id, to: chatId });

  } catch (err) {
    console.error(`❌ Failed to send to ${toPhone}:`, err.message);

    // Common error: number not on WhatsApp
    if (err.message.includes("not a valid whatsapp")) {
      return res.status(422).json({
        success: false,
        error:   `${toPhone} is not registered on WhatsApp.`,
      });
    }

    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Start Express server ───────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🌐 Bot HTTP server listening on port ${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/health`);
  console.log(`   Send:   POST http://localhost:${PORT}/send\n`);
});
