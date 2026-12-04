// -----------------------------
// sitemap.xml: public pages and every product, in all three languages.
// -----------------------------
import type { MetadataRoute } from "next";
import { getAllProducts } from "@/lib/catalog";
import { LOCALES } from "@/lib/i18n/config";
import { LEGAL_SLUGS } from "@/lib/legal-content";
import { SITE_URL, hasSupabase } from "@/lib/env";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Same cached catalogue as the shop pages.
  const slugs = hasSupabase ? (await getAllProducts()).map((p) => p.slug) : [];
  const paths = [
    "",
    "/shop",
    "/how-to-order",
    "/contact",
    ...LEGAL_SLUGS.map((s) => `/legal/${s}`),
    ...slugs.map((s) => `/product/${s}`),
  ];
  return paths.map((path) => ({
    url: `${SITE_URL}/ar${path}`,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `${SITE_URL}/${l}${path}`])) },
  }));
}
