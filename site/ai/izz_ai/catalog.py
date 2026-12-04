"""Catalog access for the AI service (Supabase, Python client).

Reads use the publishable key, so row-level security applies exactly as
for a visitor: hidden products never reach the model. Only the embed
script uses the secret key, to write vectors.
"""

from __future__ import annotations

import json
import logging
import math
import threading
import time
from functools import lru_cache
from typing import Any

from supabase import Client, create_client

from .config import settings

PRODUCT_COLUMNS = (
    "id, slug, category, name, description, offer, status, sort, "
    "product_variants(id, sku, color, color_hex, price, images, status, sort, variant_sizes(size, stock))"
)

log = logging.getLogger("izz_ai")

# Colour families the search filters on. A garment matches a family when any
# part of its English colour name ("Dark brown", "Black & white") is in it, so
# "brown" also finds caramel and dark brown pieces, never a white one.
COLOUR_FAMILIES: dict[str, set[str]] = {
    "black": {"black"},
    "white": {"white", "off-white", "cream"},
    "gray": {"gray", "light gray", "dark gray", "silver gray"},
    "navy": {"navy", "dark navy"},
    "blue": {"blue", "royal blue", "sky blue", "navy", "dark navy"},
    "brown": {"brown", "dark brown", "earth brown", "clay brown", "caramel"},  # taupe reads grey: beige only
    "beige": {"beige", "cream beige", "sand beige", "cream", "taupe"},
    "green": {"green", "bright green", "sage green", "olive", "dark olive", "mid olive"},
    "olive": {"olive", "dark olive", "mid olive"},
    "burgundy": {"burgundy"},
    "red": {"burgundy"},
    "pink": {"pink", "peach"},
}

# Category words in all three languages, so a search in any of them
# lands near the right products.
CATEGORY_WORDS = {
    "hoodie": "hoodie هودي kapüşonlu sweatshirt",
    "sweatshirt": "sweatshirt سويت شيرت crew neck",
    "pants": "sweatpants joggers بنطلون eşofman altı",
    "tshirt": "t-shirt تيشيرت tişört",
    "polo": "polo shirt بولو",
    "jacket": "jacket جاكيت ceket",
}

SIZE_ORDER = ["S", "M", "L", "XL", "XXL"]


# -----------------------------
# Clients
# -----------------------------
@lru_cache(maxsize=1)
def public_client() -> Client:
    """Supabase client with visitor rights (row-level security applies)."""
    cfg = settings()
    return create_client(cfg.supabase_url, cfg.supabase_publishable_key)


def secret_client() -> Client:
    """Supabase client with full rights; for the embed script only."""
    cfg = settings()
    if not cfg.supabase_secret_key:
        raise RuntimeError("SUPABASE_SECRET_KEY is missing in .env.local")
    return create_client(cfg.supabase_url, cfg.supabase_secret_key)


# -----------------------------
# Text helpers
# -----------------------------
def pick(text: dict[str, str] | None, locale: str) -> str:
    """Return the text in the visitor's language, falling back to Arabic, then English."""
    text = text or {}
    return text.get(locale) or text.get("ar") or text.get("en") or ""


def product_text(product: dict[str, Any]) -> str:
    """Build the text embedded for one product: names, category, colours, prices, descriptions."""
    name = product.get("name") or {}
    description = product.get("description") or {}
    variants = product.get("product_variants") or []
    colors = [
        " / ".join(c for c in (v["color"].get("en"), v["color"].get("ar"), v["color"].get("tr")) if c)
        for v in variants
    ]
    prices = [float(v["price"]) for v in variants] or [0.0]
    lines = [
        " | ".join(n for n in (name.get("en"), name.get("ar"), name.get("tr")) if n),
        CATEGORY_WORDS.get(product.get("category", ""), product.get("category", "")),
        "Colours: " + ", ".join(colors),
        f"Price: {min(prices):.0f}-{max(prices):.0f} TRY",
        description.get("en", ""),
        description.get("ar", ""),
        description.get("tr", ""),
    ]
    return "\n".join(line for line in lines if line)


def in_stock_sizes(variant: dict[str, Any]) -> list[str]:
    """Sizes that can be ordered (stock not counted, or above zero)."""
    if variant.get("status") != "active":
        return []
    sizes = [
        s["size"] for s in variant.get("variant_sizes") or [] if s.get("stock") is None or s["stock"] > 0
    ]
    return sorted(sizes, key=SIZE_ORDER.index)


def describe(
    product: dict[str, Any], locale: str, variants: list[dict[str, Any]] | None = None
) -> dict[str, Any]:
    """Compact facts about one product for the model, in the visitor's language.

    `variants` limits the colours listed (for example to the ones that match
    the customer's colour); by default every visible colour is listed.
    """
    if variants is None:
        variants = [v for v in product.get("product_variants") or [] if v.get("status") != "hidden"]
    prices = [float(v["price"]) for v in variants] or [0.0]
    return {
        "id": product["id"],
        "name": pick(product.get("name"), locale),
        "category": product.get("category"),
        "description": pick(product.get("description"), locale),
        "from_price_try": min(prices),
        "offer": product.get("offer"),
        "coming_soon": product.get("status") == "coming_soon",
        "colours": [
            {
                "name": pick(v.get("color"), locale),
                "price_try": float(v["price"]),
                "available_sizes": in_stock_sizes(v),
            }
            for v in variants
        ],
    }


# -----------------------------
# Queries
# -----------------------------
def products_by_ids(ids: list[int]) -> list[dict[str, Any]]:
    """Products in the order of the ids given; hidden ones are filtered by RLS."""
    if not ids:
        return []
    rows = public_client().table("products").select(PRODUCT_COLUMNS).in_("id", ids).execute().data
    by_id = {row["id"]: row for row in rows}
    return [by_id[i] for i in ids if i in by_id]


def match_products(
    embedding: list[float],
    category: str | None,
    max_price: float | None,
    count: int = 8,
) -> list[int]:
    """Ids of the products nearest to a query embedding (pgvector in Supabase)."""
    result = (
        public_client()
        .rpc(
            "match_products",
            {
                "query_embedding": embedding,
                "match_count": count,
                "filter_category": category,
                "max_price": max_price,
            },
        )
        .execute()
    )
    return [int(row["product_id"]) for row in result.data or []]


# -----------------------------
# In-memory catalogue (the search reads this, not the database)
# -----------------------------
CACHE_TTL = 60.0  # seconds; matches the store's own catalogue cache
_cache: dict[str, Any] = {"at": 0.0, "products": []}
_cache_lock = threading.Lock()


def _load() -> list[dict[str, Any]]:
    rows = (
        public_client()
        .table("products")
        .select(PRODUCT_COLUMNS + ", embedding")
        .neq("status", "hidden")
        .order("sort")
        .execute()
        .data
    )
    for row in rows:
        # pgvector arrives as text "[0.1, ...]" through the REST API.
        emb = row.get("embedding")
        row["embedding"] = json.loads(emb) if isinstance(emb, str) else emb
    return rows


def all_products() -> list[dict[str, Any]]:
    """Every visible product with its vector, cached for CACHE_TTL seconds.

    If a refresh fails (database or network down) the last good copy is kept,
    so the assistant keeps answering.
    """
    with _cache_lock:
        if time.monotonic() - _cache["at"] < CACHE_TTL and _cache["products"]:
            return _cache["products"]
        try:
            _cache["products"] = _load()
            _cache["at"] = time.monotonic()
        except Exception as error:  # noqa: BLE001 - any failure falls back to the last copy
            if not _cache["products"]:
                raise
            log.error("catalog refresh failed, serving the last good copy: %s", error)
        return _cache["products"]


def colour_family(variant: dict[str, Any], family: str) -> bool:
    """Tell whether the variant's colour (any part of a two-tone name) is in the family."""
    names = COLOUR_FAMILIES.get(family, {family})
    english = ((variant.get("color") or {}).get("en") or "").lower()
    return any(part.strip() in names for part in english.split("&"))


def _cosine(a: list[float] | None, b: list[float]) -> float:
    if not a:
        return -1.0
    dot = sum(x * y for x, y in zip(a, b, strict=False))
    norm = math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b))
    return dot / norm if norm else -1.0


def search(
    embedding: list[float],
    category: str | None,
    colour: str | None,
    max_price: float | None,
    products: list[dict[str, Any]] | None = None,
    count: int = 6,
) -> dict[str, list[tuple[dict[str, Any], list[dict[str, Any]]]]]:
    """Rank the catalogue by meaning, then sort it into honest groups.

    Returns {"exact": [...], "same_colour_other_categories": [...],
    "same_category_other_colours": [...]}, each a list of
    (product, matching variants), best match first. Colour and price are hard
    filters, so a white jacket is never an exact match for "brown jacket".
    """
    products = all_products() if products is None else products
    ranked = sorted(products, key=lambda p: _cosine(p.get("embedding"), embedding), reverse=True)

    def variants(p: dict[str, Any], want_colour: bool) -> list[dict[str, Any]]:
        return [
            v
            for v in p.get("product_variants") or []
            if v.get("status") != "hidden"
            and (max_price is None or float(v["price"]) <= max_price)
            and (not want_colour or colour is None or colour_family(v, colour))
        ]

    groups: dict[str, list[tuple[dict[str, Any], list[dict[str, Any]]]]] = {
        "exact": [],
        "same_colour_other_categories": [],
        "same_category_other_colours": [],
    }
    for p in ranked:
        right_category = category is None or p.get("category") == category
        coloured = variants(p, want_colour=True)
        if right_category and coloured:
            groups["exact"].append((p, coloured))
        elif colour and coloured:
            groups["same_colour_other_categories"].append((p, coloured))
        elif right_category and (any_colour := variants(p, want_colour=False)):
            groups["same_category_other_colours"].append((p, any_colour))
    return {key: value[:count] for key, value in groups.items()}
