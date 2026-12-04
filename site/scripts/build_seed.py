"""Build supabase/seed.sql and public/products/ from the old IZZ catalog.

The old shop lists every colour as its own catalog entry (85 entries). The
new store groups them: one product per model (21) with one variant per
colour, names in Arabic, English and Turkish, and stock per size.

Usage (from the site folder):
    python -I scripts/build_seed.py ../izz-original

Writes:
    supabase/seed.sql   insert statements, safe to run once on an empty catalog
    public/products/    only the photos the catalog uses
"""

from __future__ import annotations

import json
import re
import shutil
import sys
from pathlib import Path

# -----------------------------
# Fixed mappings
# -----------------------------

SIZES = ("S", "M", "L", "XL", "XXL")

# Old Arabic product type -> category key used by the new store.
CATEGORY_BY_TYPE = {
    "تيشيرت": "tshirt",
    "هودي": "hoodie",
    "بنطلون": "pants",
    "سويت شيرت": "sweatshirt",
    "بولو": "polo",
    "جاكيت": "jacket",
}

# Swatch colour shown on the hang tag. Two-tone names use the first colour.
HEX_BY_COLOR = {
    "Beige": "#D8C7A8",
    "Black": "#1D1C1C",
    "Blue": "#2F5FA8",
    "Bright green": "#3FA34D",
    "Brown": "#6B4A35",
    "Burgundy": "#6B1E2A",
    "Caramel": "#B07A45",
    "Clay brown": "#8A5A44",
    "Cream": "#EFE6D2",
    "Cream beige": "#E6DCC8",
    "Dark brown": "#4A3428",
    "Dark gray": "#4A4A48",
    "Dark navy": "#19223A",
    "Dark olive": "#4E5230",
    "Earth brown": "#7A5A40",
    "Gray": "#8D8D8A",
    "Green": "#4E7D52",
    "Light gray": "#C9C9C6",
    "Mid olive": "#7C7F4A",
    "Navy": "#1F2A44",
    "Off-white": "#EFEBE1",
    "Olive": "#6B6E3C",
    "Peach": "#F2C1A0",
    "Pink": "#E8B7C3",
    "Royal blue": "#2B4FBF",
    "Sage green": "#9AAE8E",
    "Sand beige": "#D9C8A5",
    "Silver gray": "#B4B6B5",
    "Sky blue": "#9CC3E6",
    "Taupe": "#8B7D6B",
    "White": "#F4F4F2",
}


# -----------------------------
# Reading the old shop
# -----------------------------


def load_catalog(source: Path) -> list[dict]:
    """Return the old catalog entries in their original order."""
    return json.loads((source / "api" / "catalog").read_text(encoding="utf-8"))


def load_turkish(source: Path) -> dict[str, str]:
    """Read the English -> Turkish pairs from the old tr.js object literal.

    The old site left some names untranslated; TURKISH_EXTRA fills those
    gaps (written for this rebuild, to be checked by a native speaker).
    """
    text = (source / "tr.js").read_text(encoding="utf-8")
    pair = re.compile(r"'((?:[^'\\]|\\.)*)'\s*:\s*'((?:[^'\\]|\\.)*)'")
    return {**{key: value for key, value in pair.findall(text)}, **TURKISH_EXTRA}


TURKISH_EXTRA = {
    "Beige": "Bej",
    "Black & white": "Siyah & beyaz",
    "Bright green & white": "Parlak yeşil & beyaz",
    "Brown": "Kahverengi",
    "Caramel": "Karamel",
    "Caramel & white": "Karamel & beyaz",
    "Chaos Graphic T-shirt": "Chaos Baskılı Tişört",
    "Chaos lettering and flame print on front and sleeves": ("Önde ve kollarda Chaos yazısı ve alev baskısı"),
    "Clay brown": "Kiremit kahve",
    "Collar, long sleeves and a button-up front": "Yakalı, uzun kollu, önden düğmeli",
    "Color-block design with a chest pocket": "Göğüs cepli, renk bloklu tasarım",
    "Cream": "Krem",
    "Crew neck and curved-line detailing": "Bisiklet yaka, kavisli çizgi detaylı",
    "Dark gray": "Koyu gri",
    "Dark navy": "Koyu lacivert",
    "Dark olive": "Koyu zeytin yeşili",
    "Earth brown": "Toprak kahve",
    "Green & white": "Yeşil & beyaz",
    "Light gray": "Açık gri",
    "Mawj Curved-line T-shirt": "Mawj Kavisli Çizgili Tişört",
    "Mid olive": "Orta zeytin yeşili",
    "Moderate straight oversized fit · One rear pocket · Drawstring elastic waist"
    " · Embroidered logo, not printed · Adjustable drawcord hems": (
        "Dengeli düz oversize kesim · Tek arka cep · Bağcıklı lastikli bel"
        " · Baskı değil, nakışlı logo · Ayarlanabilir paça büzgü ipi"
    ),
    "Moderate straight oversized fit · One rear pocket · Drawstring elastic waist"
    " · No logo · Adjustable drawcord hems": (
        "Dengeli düz oversize kesim · Tek arka cep · Bağcıklı lastikli bel"
        " · Logosuz · Ayarlanabilir paça büzgü ipi"
    ),
    "Off-white": "Kırık beyaz",
    "Olive": "Zeytin yeşili",
    "Open collar and short sleeves": "Açık yaka, kısa kollu",
    "Peach": "Şeftali",
    "Peach & white": "Şeftali & beyaz",
    "Polo": "Polo",
    "Roqi Button-up Jacket": "Roqi Düğmeli Ceket",
    "Royal blue": "Saks mavisi",
    "Sage green": "Adaçayı yeşili",
    "Sand beige": "Kum beji",
    "Silver gray": "Gümüş gri",
    "Tabayun Color-block Pocket T-shirt": "Tabayun Renk Bloklu Cepli Tişört",
    "Taupe": "Vizon",
    "White & black": "Beyaz & siyah",
    "White & gray": "Beyaz & gri",
}


def to_turkish(english: str, turkish: dict[str, str]) -> str:
    """Translate a phrase, falling back segment by segment, then to English."""
    if english in turkish:
        return turkish[english]
    segments = english.split(" · ")
    return " · ".join(turkish.get(segment, segment) for segment in segments)


# -----------------------------
# SQL helpers
# -----------------------------


def sql_text(value: str | None) -> str:
    """Quote a value as a SQL string literal (or null)."""
    if value is None:
        return "null"
    return "'" + value.replace("'", "''") + "'"


def sql_json(value: dict) -> str:
    """Quote a dict as a jsonb literal."""
    return sql_text(json.dumps(value, ensure_ascii=False)) + "::jsonb"


def sql_array(values: list[str]) -> str:
    """Quote a list of strings as a text[] literal."""
    return "array[" + ", ".join(sql_text(v) for v in values) + "]::text[]"


# -----------------------------
# Conversion
# -----------------------------


def offer_for(entry: dict, category: str) -> str | None:
    """Pick the offer with the old shop's rule: four-pack group, otherwise tees and polos."""
    if entry["group"] == "four-offer":
        return "four_for_1000"
    if category in ("tshirt", "polo"):
        return "three_for_1000"
    return None


def variant_status(entry: dict) -> str:
    """Map the old flags to the new status values."""
    if entry.get("hidden"):
        return "hidden"
    if entry.get("comingSoon"):
        return "coming_soon"
    return "active"


def image_paths(entry: dict) -> list[str]:
    """List the main photo first, then the extra angles, without duplicates."""
    paths = [entry["image"], *entry.get("angleImages", [])]
    return list(dict.fromkeys(p for p in paths if p))


def build(source: Path, site: Path) -> None:
    """Write seed.sql and copy the photos it references."""
    catalog = load_catalog(source)
    turkish = load_turkish(source)

    products: dict[str, dict] = {}
    for entry in catalog:
        group = products.setdefault(entry["group"], {"entries": [], "first": entry})
        group["entries"].append(entry)

    lines = [
        "-- Generated by scripts/build_seed.py from the old IZZ catalog.",
        "-- Run once, after schema.sql, on an empty catalog.",
        "begin;",
    ]
    images_used: set[str] = set()

    for sort, (slug, group) in enumerate(products.items()):
        first = group["first"]
        category = CATEGORY_BY_TYPE[first["type"]]
        name = {
            "ar": first["groupName"],
            "en": first["groupNameEn"],
            "tr": to_turkish(first["groupNameEn"], turkish),
        }
        description = {
            "ar": first.get("description", ""),
            "en": first.get("descriptionEn", ""),
            "tr": to_turkish(first.get("descriptionEn", ""), turkish),
        }
        statuses = {variant_status(e) for e in group["entries"]}
        status = "active" if "active" in statuses else "coming_soon"

        lines.append(
            "insert into public.products (slug, category, name, description, offer, status, sort) "
            f"values ({sql_text(slug)}, {sql_text(category)}, {sql_json(name)}, "
            f"{sql_json(description)}, {sql_text(offer_for(first, category))}, "
            f"{sql_text(status)}, {sort});"
        )

        for variant_sort, entry in enumerate(group["entries"]):
            color_en = entry["colorEn"]
            color = {
                "ar": entry["color"],
                "en": color_en,
                "tr": to_turkish(color_en, turkish),
            }
            hex_value = HEX_BY_COLOR.get(color_en.split(" & ")[0], "#888888")
            images = image_paths(entry)
            images_used.update(images)
            public_images = [f"/products/{Path(p).name}" for p in images]

            lines.append(
                "insert into public.product_variants "
                "(product_id, sku, color, color_hex, price, compare_at_price, images, status, sort) "
                f"select id, {sql_text(entry['sku'])}, {sql_json(color)}, {sql_text(hex_value)}, "
                f"{entry['price']}, {entry.get('oldPrice') or 'null'}, "
                f"{sql_array(public_images)}, {sql_text(variant_status(entry))}, {variant_sort} "
                f"from public.products where slug = {sql_text(slug)};"
            )

            # Sold-out sizes start at 0; the rest are "not counted" (null)
            # until the owner enters real stock in the dashboard.
            sold_out = set(entry.get("soldOutSizes") or [])
            for size in SIZES:
                stock = "0" if entry.get("soldOut") or size in sold_out else "null"
                lines.append(
                    "insert into public.variant_sizes (variant_id, size, stock) "
                    f"select id, {sql_text(size)}, {stock} from public.product_variants "
                    f"where sku = {sql_text(entry['sku'])};"
                )

    lines.append("commit;")
    out_sql = site / "supabase" / "seed.sql"
    out_sql.write_text("\n".join(lines) + "\n", encoding="utf-8")

    # Copy only the photos the catalog references.
    out_dir = site / "public" / "products"
    out_dir.mkdir(parents=True, exist_ok=True)
    missing = []
    for path in sorted(images_used):
        src = source / path.lstrip("/")
        if src.is_file():
            shutil.copy2(src, out_dir / src.name)
        else:
            missing.append(path)

    print(f"{len(products)} products, {len(catalog)} variants -> {out_sql}")
    print(f"{len(images_used) - len(missing)} photos copied, {len(missing)} missing")
    for path in missing:
        print(f"  missing: {path}")


# -----------------------------
# Entry point
# -----------------------------

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: python -I scripts/build_seed.py <path to izz-original>")
    build(Path(sys.argv[1]).resolve(), Path(__file__).resolve().parent.parent)
