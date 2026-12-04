"""Set up the Supabase database in one go: schema, migrations, catalog and the owner account.

Usage (from the site folder):
    ai/.venv/Scripts/python scripts/setup_db.py            schema + catalog
    ai/.venv/Scripts/python scripts/setup_db.py --owner you@example.com
                                                           also make that account the owner

Needs SUPABASE_DB_URL in .env.local: Supabase dashboard -> Connect -> "Session pooler"
connection string (it contains the database password, so it stays in .env.local only).
The schema step is skipped when the tables already exist, so it is safe to run again.
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

import psycopg
from dotenv import load_dotenv

SITE = Path(__file__).resolve().parent.parent


def run_sql_file(conn: psycopg.Connection, path: Path) -> None:
    """Execute a whole .sql file in one transaction."""
    with conn.transaction():
        conn.execute(path.read_text(encoding="utf-8"))
    print(f"applied {path.name}")


def main() -> int:
    """Apply schema and seed if needed, optionally promote the owner."""
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--owner", help="email of the account that gets the dashboard")
    args = parser.parse_args()

    load_dotenv(SITE / ".env.local")
    db_url = os.getenv("SUPABASE_DB_URL", "").strip()
    if not db_url:
        print("Add SUPABASE_DB_URL to site/.env.local first (see SETUP.md).")
        return 1

    with psycopg.connect(db_url, autocommit=True) as conn:
        # -----------------------------
        # Schema (once)
        # -----------------------------
        exists = conn.execute("select to_regclass('public.products') is not null").fetchone()[0]
        if exists:
            print("schema already there, skipped")
        else:
            run_sql_file(conn, SITE / "supabase" / "schema.sql")

        # -----------------------------
        # Migrations (each file is safe to run again)
        # -----------------------------
        for migration in sorted((SITE / "supabase" / "migrations").glob("*.sql")):
            run_sql_file(conn, migration)

        # -----------------------------
        # Catalog (only into an empty catalog)
        # -----------------------------
        count = conn.execute("select count(*) from public.products").fetchone()[0]
        if count:
            print(f"catalog already has {count} products, skipped")
        else:
            # seed.sql has its own begin/commit.
            conn.execute((SITE / "supabase" / "seed.sql").read_text(encoding="utf-8"))
            print("applied seed.sql")

        # -----------------------------
        # Owner role
        # -----------------------------
        if args.owner:
            updated = conn.execute(
                "update public.profiles set role = 'owner' "
                "where id = (select id from auth.users where lower(email) = lower(%s))",
                (args.owner,),
            ).rowcount
            if updated:
                print(f"{args.owner} is now the owner")
            else:
                print(f"No account for {args.owner} yet: sign up in the store first, then run this again.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
