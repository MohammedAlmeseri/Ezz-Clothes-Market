// -----------------------------
// What the header needs about the visitor: signed in, owner, cart size.
// -----------------------------
import "server-only";
import { cache } from "react";
import { createClient, getUser } from "@/lib/supabase/server";

export interface SessionSummary {
  signedIn: boolean;
  isOwner: boolean;
  name: string | null;
  cartCount: number;
}

// Once per request, however many components ask.
export const getSessionSummary = cache(async (): Promise<SessionSummary> => {
  const supabase = await createClient();
  const user = await getUser();
  if (!user) return { signedIn: false, isOwner: false, name: null, cartCount: 0 };

  const [{ data: profile }, { data: cart }] = await Promise.all([
    supabase.from("profiles").select("full_name, role").eq("id", user.id).single(),
    supabase.from("cart_items").select("quantity").eq("user_id", user.id),
  ]);
  return {
    signedIn: true,
    isOwner: profile?.role === "owner",
    name: profile?.full_name ?? null,
    cartCount: (cart ?? []).reduce((sum, row) => sum + Number(row.quantity), 0),
  };
});
