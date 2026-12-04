// -----------------------------
// Recommendation rows, all served by pgvector functions in Supabase:
//   * forYou      the signed-in user's taste (average of recent views)
//   * similarTo   nearest products to one product
//   * bestSellers fallback for visitors and new users
// Each returns [] when embeddings haven't been created yet, so pages
// simply hide the row. The two public rankings are cached (they are the
// same for everyone); "for you" is personal and never cached.
// -----------------------------
import "server-only";
import { unstable_cache } from "next/cache";
import { createClient, createPublicClient } from "@/lib/supabase/server";
import { CATALOG_TAG, getProductsByIds } from "@/lib/catalog";
import { withLastGood } from "@/lib/last-good";
import type { Product } from "@/lib/types";

const RANKING_TTL = 600; // seconds: rankings move slowly

type Client = ReturnType<typeof createPublicClient> | Awaited<ReturnType<typeof createClient>>;

async function idsFrom(supabase: Client, rpc: string, args: Record<string, unknown>): Promise<number[]> {
  const { data, error } = await supabase.rpc(rpc, args);
  if (error) throw error; // never cache a failure; withLastGood or orNone handles it
  return Array.isArray(data) ? data.map((row: { product_id: number }) => Number(row.product_id)) : [];
}

/** A failed ranking hides its row instead of breaking the page. */
const orNone = (ids: Promise<number[]>) => ids.catch(() => [] as number[]);

const publicRanking = withLastGood(
  "ranking",
  unstable_cache(
    (rpc: string, args: Record<string, unknown>) => idsFrom(createPublicClient(), rpc, args),
    ["ranking-v1"],
    { tags: [CATALOG_TAG], revalidate: RANKING_TTL },
  ),
);

export async function forYou(count = 8): Promise<Product[]> {
  return getProductsByIds(
    await orNone(idsFrom(await createClient(), "recommend_for_me", { match_count: count })),
  );
}

export async function similarTo(productId: number, count = 4): Promise<Product[]> {
  return getProductsByIds(
    await orNone(publicRanking("similar_products", { p_product_id: productId, match_count: count })),
  );
}

export async function bestSellers(count = 8): Promise<Product[]> {
  return getProductsByIds(await orNone(publicRanking("best_sellers", { match_count: count })));
}
