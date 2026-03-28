/**
 * Next.js API Route: POST /api/notify-provider
 *
 * Bridges the Next.js website to the whatsapp-web.js bot server.
 * Credentials are kept server-side — never exposed to the browser.
 *
 * Body: { toPhone: string, message: string }
 */

import { NextRequest, NextResponse } from "next/server";

const BOT_URL    = process.env.WHATSAPP_BOT_URL    || "http://localhost:3001";
const BOT_SECRET = process.env.WHATSAPP_BOT_SECRET || "homefix_bot_secret_123";

export async function POST(req: NextRequest) {
  try {
    const { toPhone, message } = await req.json();

    if (!toPhone || !message) {
      return NextResponse.json(
        { success: false, error: "toPhone and message are required" },
        { status: 400 }
      );
    }

    // Call the whatsapp-web.js bot server
    const res = await fetch(`${BOT_URL}/send`, {
      method:  "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bot-secret": BOT_SECRET,
      },
      body: JSON.stringify({ toPhone, message }),
    });

    const data = await res.json();

    if (res.ok && data.success) {
      console.log(`[notify-provider] ✅ WhatsApp sent to ${toPhone}`);
      return NextResponse.json({ success: true, messageId: data.messageId });
    }

    console.error("[notify-provider] Bot error:", data.error);
    return NextResponse.json(
      { success: false, error: data.error || "Bot server error" },
      { status: 502 }
    );

  } catch (err) {
    // Bot server down — log but never crash the booking
    console.error("[notify-provider] Bot server unreachable:", err);
    return NextResponse.json(
      { success: false, error: "WhatsApp bot server unreachable" },
      { status: 503 }
    );
  }
}
