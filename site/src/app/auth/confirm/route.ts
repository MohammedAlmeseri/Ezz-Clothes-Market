// -----------------------------
// Email links land here: account confirmation and password reset.
// Supports both Supabase link styles (?code= and ?token_hash=&type=),
// signs the visitor in, then forwards to a same-site page.
// -----------------------------
import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isLocale } from "@/lib/i18n/config";
import { safePath } from "@/lib/safe-path";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safePath(searchParams.get("next"), "/ar");
  const first = next.split("/")[1] ?? "";
  const locale = isLocale(first) ? first : "ar";
  const supabase = await createClient();

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
      : { error: new Error("missing token") };

  if (error) {
    return NextResponse.redirect(new URL(`/${locale}/sign-in?error=linkExpired`, origin));
  }
  return NextResponse.redirect(new URL(next, origin));
}
