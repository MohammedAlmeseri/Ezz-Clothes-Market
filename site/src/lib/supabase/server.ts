// -----------------------------
// Supabase clients for server code (Server Components, Server Actions,
// Route Handlers). A new client per request, as @supabase/ssr requires.
// -----------------------------
import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, serverEnv } from "@/lib/env";

/** Acts as the signed-in visitor; row-level security applies. */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        // Server Components can't write cookies; the proxy refreshes the
        // session on every request, so this can be ignored there.
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          /* called from a Server Component */
        }
      },
    },
  });
}

/**
 * Anonymous client with no cookies, for public data inside cached loaders
 * (cached functions can't read the request). Row-level security applies.
 */
export function createPublicClient() {
  return createPlainClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Full-access client using the secret key. Bypasses row-level security,
 * so use it only after checking who the user is, and never send its
 * results to the browser unfiltered.
 */
export function createAdminClient() {
  const { supabaseSecretKey } = serverEnv();
  if (!supabaseSecretKey) {
    throw new Error("SUPABASE_SECRET_KEY is missing in .env.local");
  }
  return createPlainClient(SUPABASE_URL, supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * The signed-in user's id and email, or null. Read from the session token's
 * verified claims, so pages don't make a network trip to Supabase Auth just to
 * learn who is signed in. Server actions that change data keep using
 * supabase.auth.getUser(), and row-level security checks every query anyway.
 */
// cache(): the header and the page both ask, but it runs once per request.
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  return claims?.sub ? { id: claims.sub, email: typeof claims.email === "string" ? claims.email : "" } : null;
});

/** The signed-in user's profile row, or null. */
export async function getProfile() {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, phone, locale, role")
    .eq("id", user.id)
    .single();
  return data ? { ...data, email: user.email } : null;
}
