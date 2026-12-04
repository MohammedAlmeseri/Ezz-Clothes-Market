"""Embed every product with OpenAI and store the vectors in Supabase (pgvector).

Run after seeding and again after editing products:

    .venv/Scripts/python embed_products.py

Only products whose text changed since the last run are re-embedded, so
running it again costs almost nothing.
"""

from __future__ import annotations

import json
import sys

from openai import OpenAI

from izz_ai.catalog import PRODUCT_COLUMNS, product_text, secret_client
from izz_ai.config import settings


def main() -> int:
    """Embed changed products; return a process exit code."""
    cfg = settings()
    if not (cfg.supabase_url and cfg.supabase_secret_key and cfg.openai_api_key):
        print("Missing NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY or OPENAI_API_KEY in .env.local")
        return 1

    # -----------------------------
    # Read products and find the ones whose text changed
    # -----------------------------
    supabase = secret_client()
    products = supabase.table("products").select(f"{PRODUCT_COLUMNS}, embedding_source").execute().data
    pending = [
        (product["id"], text)
        for product in products
        if (text := product_text(product)) != product.get("embedding_source")
    ]
    print(f"{len(products)} products, {len(pending)} to embed with {cfg.embedding_model}")
    if not pending:
        return 0

    # -----------------------------
    # One batched embeddings call, then one update per product
    # -----------------------------
    client = OpenAI(api_key=cfg.openai_api_key)
    result = client.embeddings.create(model=cfg.embedding_model, input=[text for _, text in pending])
    for (product_id, text), item in zip(pending, result.data, strict=True):
        supabase.table("products").update(
            {"embedding": json.dumps(item.embedding), "embedding_source": text}
        ).eq("id", product_id).execute()
    print("Done.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
