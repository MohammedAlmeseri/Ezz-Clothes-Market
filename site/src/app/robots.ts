// -----------------------------
// robots.txt: keep account, checkout and dashboard pages out of search.
// -----------------------------
import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const privatePaths = ["account", "cart", "checkout", "orders", "favourites", "admin"].flatMap((p) =>
    ["ar", "en", "tr"].map((l) => `/${l}/${p}`),
  );
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/auth/", ...privatePaths] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
