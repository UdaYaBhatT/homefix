/**
 * HomeFix — WhatsApp Notification System
 * Uses your own WhatsApp number via whatsapp-web.js bot server.
 * Phone numbers are fetched DYNAMICALLY from Firestore — never hardcoded.
 */

import { doc, getDoc } from "firebase/firestore";
import { db } from "./firebase";

// ── Types ──────────────────────────────────────────────────────────────────

export interface ProviderProfile {
  uid:      string;
  fullName: string;
  phone:    string;
  email:    string;
  category: string;
}

export interface BookingNotificationPayload {
  bookingId:       string;
  customerName:    string;
  customerPhone:   string;
  customerEmail:   string;
  serviceName:     string;
  serviceCategory: string;
  scheduledDate:   string;
  scheduledTime:   string;
  address:         string;
  totalAmount:     number;
  notes?:          string;
  locationMode?:   string;
  liveLocationUrl?: string;
}

export interface WhatsAppResult {
  success:    boolean;
  messageId?: string;
  error?:     string;
}

// ── Fetch provider profile dynamically from Firestore ─────────────────────

export async function fetchProviderProfile(
  providerUid: string
): Promise<ProviderProfile | null> {
  try {
    const snap = await getDoc(doc(db, "users", providerUid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid:      providerUid,
      fullName: d.fullName || d.name || "Provider",
      phone:    d.phone    || d.whatsapp || "",
      email:    d.email    || "",
      category: d.category || "",
    };
  } catch (err) {
    console.error("[fetchProviderProfile] Failed:", err);
    return null;
  }
}

// ── Message builder ────────────────────────────────────────────────────────

export function buildBookingWhatsAppMessage(
  booking: BookingNotificationPayload,
  providerName: string
): string {
  const lines = [
    `🔔 *New Booking — HomeFix*`,
    ``,
    `Hello ${providerName}! You have a new service request.`,
    ``,
    `━━━━━━━━━━━━━━━━━━━━`,
    `📋 *Service:*  ${booking.serviceName}`,
    `👤 *Customer:* ${booking.customerName}`,
    `📞 *Contact:*  ${booking.customerPhone || booking.customerEmail || "—"}`,
    `📅 *Date:*     ${booking.scheduledDate}`,
    `🕐 *Time:*     ${booking.scheduledTime}`,
    `📍 *Address:*  ${booking.address}`,
    `💰 *Amount:*   Rs. ${booking.totalAmount.toLocaleString()}`,
  ];

  if (booking.notes) {
    lines.push(`📝 *Notes:*    ${booking.notes}`);
  }
  if (booking.liveLocationUrl) {
    lines.push(`🗺️ *Live Map:* ${booking.liveLocationUrl}`);
  }

  lines.push(
    `━━━━━━━━━━━━━━━━━━━━`,
    ``,
    `🆔 Booking ID: ${booking.bookingId}`,
    ``,
    `👉 Please log in to HomeFix to *Accept* or *Decline* this booking.`,
    `🔗 https://homefix.com/provider-dashboard`
  );

  return lines.join("\n");
}

// ── Main function: fetch phone + send notification ─────────────────────────

export async function notifyProviderWhatsApp(
  providerUid: string,
  booking: BookingNotificationPayload
): Promise<WhatsAppResult> {

  // Step 1: Dynamically fetch provider's phone from Firestore
  const provider = await fetchProviderProfile(providerUid);

  if (!provider) {
    return { success: false, error: `Provider ${providerUid} not found in database.` };
  }
  if (!provider.phone) {
    return { success: false, error: `Provider ${provider.fullName} has no phone number on file.` };
  }

  // Step 2: Build message
  const message = buildBookingWhatsAppMessage(booking, provider.fullName);

  // Step 3: Call Next.js API route → which calls the whatsapp-web.js bot server
  try {
    const res = await fetch("/api/notify-provider", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ toPhone: provider.phone, message }),
    });
    const data = await res.json();
    return data as WhatsAppResult;
  } catch (err) {
    return { success: false, error: `API call failed: ${(err as Error).message}` };
  }
}
