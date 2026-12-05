"""Tests for the parts of the AI service that need no network.

Run:  .venv/Scripts/python -m pytest
"""

from __future__ import annotations

import json

from izz_ai import assistant, catalog

HOODIE = {
    "id": 7,
    "category": "hoodie",
    "status": "active",
    "offer": None,
    "name": {"ar": "هودي أوفر سايز", "en": "Oversize hoodie", "tr": "Oversize kapüşonlu"},
    "description": {"en": "Moderate oversized fit"},
    "product_variants": [
        {
            "color": {"ar": "بني", "en": "Brown", "tr": "Kahverengi"},
            "price": 760,
            "status": "active",
            "variant_sizes": [
                {"size": "L", "stock": None},
                {"size": "S", "stock": 0},
                {"size": "M", "stock": 3},
            ],
        },
        {"color": {"en": "Black"}, "price": 800, "status": "hidden", "variant_sizes": []},
    ],
}


def test_product_text_covers_all_languages() -> None:
    text = catalog.product_text(HOODIE)
    assert "Oversize hoodie" in text and "هودي أوفر سايز" in text and "Kahverengi" in text
    assert "Price: 760-800 TRY" in text


def test_in_stock_sizes_skips_sold_out_and_sorts() -> None:
    assert catalog.in_stock_sizes(HOODIE["product_variants"][0]) == ["M", "L"]


def test_describe_hides_hidden_colours_and_uses_locale() -> None:
    facts = catalog.describe(HOODIE, "ar")
    assert facts["name"] == "هودي أوفر سايز"
    assert [c["name"] for c in facts["colours"]] == ["بني"]
    assert facts["from_price_try"] == 760


# -----------------------------
# Search: colour is a hard filter, and "none" is answered honestly
# -----------------------------
def _product(pid: int, category: str, colours: list[str], vector: list[float]) -> dict:
    return {
        "id": pid,
        "category": category,
        "status": "active",
        "name": {"en": f"{category} {pid}"},
        "embedding": vector,
        "product_variants": [
            {"sku": f"{pid}-{c}", "color": {"en": c}, "price": 700, "status": "active", "variant_sizes": []}
            for c in colours
        ],
    }


CATALOG = [
    _product(1, "jacket", ["White", "Black"], [1.0, 0.0]),
    _product(2, "hoodie", ["Dark brown", "Navy"], [0.9, 0.1]),
    _product(3, "tshirt", ["Caramel & white"], [0.5, 0.5]),
    _product(4, "hoodie", ["Black"], [0.8, 0.2]),
]


def test_colour_families_match_shades_and_two_tone_names() -> None:
    assert catalog.colour_family({"color": {"en": "Dark brown"}}, "brown")
    assert catalog.colour_family({"color": {"en": "Caramel & white"}}, "brown")
    assert not catalog.colour_family({"color": {"en": "White"}}, "brown")


def test_brown_jacket_with_no_brown_jacket_offers_brown_elsewhere() -> None:
    groups = catalog.search([1.0, 0.0], "jacket", "brown", None, products=CATALOG)
    assert groups["exact"] == []  # the white/black jacket is NOT a match
    alternatives = [(p["id"], [v["sku"] for v in vs]) for p, vs in groups["same_colour_other_categories"]]
    assert alternatives == [(2, ["2-Dark brown"]), (3, ["3-Caramel & white"])]
    assert [p["id"] for p, _ in groups["same_category_other_colours"]] == [1]


def test_cards_prefer_exact_matches_then_same_colour() -> None:
    session = assistant.Session(locale="en")
    args = json.dumps({"query": "brown jacket", "category": "jacket", "colour": "brown", "max_price": None})
    original = catalog.all_products
    catalog.all_products = lambda: CATALOG  # type: ignore[assignment]
    try:
        result = assistant.run_tool(session, "search_products", args, embedder=lambda _: [1.0, 0.0])
    finally:
        catalog.all_products = original  # type: ignore[assignment]
    assert result["exact"] == []
    assert result["cards_shown"] == [2, 3, 1]  # brown pieces first, then the jacket in other colours
    assert session.cards()[0] == {"id": 2, "skus": ["2-Dark brown"]}


def test_outfit_shows_every_search_and_the_pieces_the_reply_names_first() -> None:
    session = assistant.Session(locale="en")
    original = catalog.all_products
    catalog.all_products = lambda: CATALOG  # type: ignore[assignment]
    try:
        for category in ("hoodie", "jacket"):  # one search per piece, like "black pants, white top"
            args = json.dumps({"query": category, "category": category, "colour": None, "max_price": None})
            assistant.run_tool(session, "search_products", args, embedder=lambda _: [1.0, 0.0])
    finally:
        catalog.all_products = original  # type: ignore[assignment]
    # Each search gets cards in turn; the second search no longer replaces the first.
    assert [c["id"] for c in session.cards()] == [2, 1, 4]
    # The piece the reply recommends comes first, so the text and the cards agree.
    assert [c["id"] for c in session.cards("Try the hoodie 4 with the jacket 1.")] == [4, 1, 2]
    assert session.cards()[0] == {"id": 2, "skus": ["2-Dark brown", "2-Navy"]}  # no names leak to the store


def test_price_limit_is_a_hard_filter() -> None:
    groups = catalog.search([1.0, 0.0], "hoodie", None, 500, products=CATALOG)
    assert groups["exact"] == []


def test_bad_tool_arguments_are_reported_not_raised() -> None:
    session = assistant.Session(locale="en")
    assert assistant.run_tool(session, "search_products", "{not json") == {"error": "invalid arguments"}


def test_service_token_rejects_wrong_and_non_ascii_tokens(monkeypatch) -> None:
    import pytest
    from fastapi import HTTPException

    import app
    from izz_ai.config import Settings

    monkeypatch.setattr(app, "settings", lambda: Settings("", "", "", "", "", "", "right-token"))
    app.require_token("Bearer right-token")  # accepted: no exception
    for bad in ("Bearer wrong", "Bearer عزز", ""):
        with pytest.raises(HTTPException) as caught:
            app.require_token(bad)
        assert caught.value.status_code == 401
