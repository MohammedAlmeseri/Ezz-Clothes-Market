// -----------------------------
// Environment settings
// Values come from .env.local on this computer and from the Vercel
// project settings online. Server-only keys never reach the browser
// because they have no NEXT_PUBLIC_ prefix.
// -----------------------------

/** Public: safe in the browser. */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
// On Vercel without NEXT_PUBLIC_SITE_URL, fall back to the project's production
// address, so email links never point at localhost.
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000")
).replace(/\/$/, "");

/** The shop's WhatsApp number in international format, digits only. */
export const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "905380718076";

/** True once the Supabase keys are filled in. */
export const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

/** Server-only settings. Import from server code only. */
export function serverEnv() {
  return {
    supabaseSecretKey: process.env.SUPABASE_SECRET_KEY ?? "",
    // The Python AI service (site/ai) and the token it expects.
    aiServiceUrl: (process.env.AI_SERVICE_URL ?? "http://127.0.0.1:8000").replace(/\/$/, ""),
    aiServiceToken: (process.env.AI_SERVICE_TOKEN ?? "").trim(),
    resendKey: process.env.RESEND_API_KEY ?? "",
    emailFrom: process.env.EMAIL_FROM ?? "IZZ <orders@example.com>",
    paymentProvider: process.env.PAYMENT_PROVIDER ?? "test",
  };
}
