"""Tests for mark_order_paid against the real Supabase database.

Everything runs inside one transaction that is rolled back at the end, so
no test order or stock change is ever kept. Skipped when SUPABASE_DB_URL is
not set in site/.env.local.

Run:  .venv/Scripts/python -m pytest tests/test_database.py
"""

from __future__ import annotations

import json
import os
from pathlib import Path

import pytest
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / ".env.local", override=True)
DB_URL = os.getenv("SUPABASE_DB_URL", "").strip()
pytestmark = pytest.mark.skipif(not DB_URL, reason="SUPABASE_DB_URL not set")


@pytest.fixture
def db():
    psycopg = pytest.importorskip("psycopg")
    conn = psycopg.connect(DB_URL)
    try:
        yield conn
    finally:
        conn.rollback()  # never keep test data
        conn.close()


def make_order(db, variant_id: int, size: str, quantity: int) -> str:
    """Insert an unpaid order with one line; return its id."""
    order_id = db.execute(
        "insert into public.orders (subtotal, total, contact, shipping_address) "
        "values (0, 0, %s, %s) returning id",
        (json.dumps({"name": "test"}), json.dumps({"city": "test"})),
    ).fetchone()[0]
    db.execute(
        "insert into public.order_items (order_id, variant_id, product_name, color_name, size, "
        "quantity, unit_price, line_total) values (%s, %s, '{}', '{}', %s, %s, 0, 0)",
        (order_id, variant_id, size, quantity),
    )
    return order_id


def stock_of(db, variant_id: int, size: str) -> int | None:
    return db.execute(
        "select stock from public.variant_sizes where variant_id = %s and size = %s", (variant_id, size)
    ).fetchone()[0]


def test_paid_order_counts_stock_down_once(db) -> None:
    variant_id = db.execute("select id from public.product_variants limit 1").fetchone()[0]
    db.execute(
        "update public.variant_sizes set stock = 2 where variant_id = %s and size = 'M'", (variant_id,)
    )
    order_id = make_order(db, variant_id, "M", 1)

    db.execute("select public.mark_order_paid(%s, 'test-ref')", (order_id,))
    assert stock_of(db, variant_id, "M") == 1
    assert db.execute("select status from public.orders where id = %s", (order_id,)).fetchone()[0] == "paid"

    # A second confirmation (for example a repeated webhook) changes nothing.
    db.execute("select public.mark_order_paid(%s, 'test-ref')", (order_id,))
    assert stock_of(db, variant_id, "M") == 1


def test_oversold_order_gets_a_note(db) -> None:
    variant_id = db.execute("select id from public.product_variants limit 1").fetchone()[0]
    db.execute(
        "update public.variant_sizes set stock = 1 where variant_id = %s and size = 'L'", (variant_id,)
    )
    order_id = make_order(db, variant_id, "L", 3)

    db.execute("select public.mark_order_paid(%s, 'test-ref')", (order_id,))
    assert stock_of(db, variant_id, "L") == 0
    notes = db.execute(
        "select note from public.order_events where order_id = %s and kind = 'note'", (order_id,)
    ).fetchall()
    assert any("Oversold" in note for (note,) in notes)
