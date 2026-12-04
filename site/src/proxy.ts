// -----------------------------
// Proxy: runs before every page request.
//   1. Sends visitors without a language in the URL to /ar, /en or /tr.
//   2. Refreshes the Supabase session cookie (the only place that does).
//   3. Keeps signed-out visitors away from account and dashboard pages.
// -----------------------------
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n/config";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, hasSupabase } from "@/lib/env";

// Pages that need a signed-in user (after the language segment).
const PROTECTED = ["/account", "/cart", "/checkout", "/orders", "/favourites", "/admin"];

// -----------------------------
// Language choice: saved cookie, then browser language, then Arabic
// -----------------------------
function preferredLocale(request: NextRequest): string {
  const saved = request.cookies.get("locale")?.value;
  if (saved && isLocale(saved)) return saved;
  const header = request.headers.get("accept-language") ?? "";
  for (const part of header.split(",")) {
    const code = part.split(";")[0]?.trim().slice(0, 2).toLowerCase();
    if (code && isLocale(code)) return code;
  }
  return DEFAULT_LOCALE;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Add the language segment when it is missing.
  const first = pathname.split("/")[1] ?? "";
  if (!isLocale(first)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${preferredLocale(request)}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  if (!hasSupabase) return NextResponse.next();

  // 2. Refresh the session; setAll copies new cookies onto the response.
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        // Stop CDNs caching a response that carries a session.
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, String(value));
        }
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  // 3. Protected pages: send signed-out visitors to sign in, then back.
  const rest = pathname.slice(first.length + 1) || "/";
  if (!signedIn && PROTECTED.some((p) => rest === p || rest.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = `/${first}/sign-in`;
    url.search = `?next=${encodeURIComponent(pathname)}`;
    const redirect = NextResponse.redirect(url);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except API routes, Next.js internals and files with an extension.
    "/((?!api|_next/static|_next/image|auth/|.*\\.[\\w]+$).*)",
  ],
};
