/**
 * OTP Email sender using EmailJS (free, browser-side, no backend needed)
 *
 * SETUP REQUIRED (one-time, free):
 * 1. Go to https://emailjs.com → sign up free
 * 2. Add a service: Gmail → connect your Gmail (e.g. homefix.noreply@gmail.com)
 * 3. Create a template with these variables:
 *      {{to_email}}  {{to_name}}  {{otp_code}}  {{app_name}}
 *    Subject: "Your HomeFix verification code: {{otp_code}}"
 *    Body (HTML):
 *      Hi {{to_name}},<br><br>
 *      Your HomeFix verification code is:<br>
 *      <h2 style="letter-spacing:8px;color:#2563EB">{{otp_code}}</h2>
 *      This code expires in 10 minutes. Do not share it with anyone.<br><br>
 *      – The HomeFix Team
 * 4. Copy your Service ID, Template ID, and Public Key below.
 */

// ── Fill these in from your EmailJS dashboard ──────────────────────────────
export const EMAILJS_SERVICE_ID  = "homefix0202";   // e.g. "service_abc123"
export const EMAILJS_TEMPLATE_ID = "template_dydl7u8";      // e.g. "template_xyz789"
export const EMAILJS_PUBLIC_KEY  = "oW7NmLILwNh_7Wn5j";   // e.g. "abcDEFghiJKL..."
// ───────────────────────────────────────────────────────────────────────────

/** Generate a 6-digit OTP */
export function generateOTP(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/** Send OTP email via EmailJS. Returns { success, error? } */
export async function sendOTPEmail(
  toEmail: string,
  toName: string,
  otp: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id:  EMAILJS_SERVICE_ID,
        template_id: EMAILJS_TEMPLATE_ID,
        user_id:     EMAILJS_PUBLIC_KEY,
        template_params: {
          to_email: toEmail,
          to_name:  toName || toEmail.split("@")[0],
          otp_code: otp,
          app_name: "HomeFix",
        },
      }),
    });
    if (res.ok) return { success: true };
    const text = await res.text();
    return { success: false, error: `EmailJS error: ${text}` };
  } catch (err) {
    return { success: false, error: `Network error sending OTP: ${(err as Error).message}` };
  }
}
