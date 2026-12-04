# IZZ / عز store

Arabic-first clothing store (Arabic, English, Turkish) in the C2 Naskh identity.

- **Run it:** double-click `open-store.bat` in the parent folder. First time: follow [SETUP.md](SETUP.md).
- **Plan and decisions:** [goal.md](../goal.md) in the repository root

## Layout

| Folder | What |
|---|---|
| `src/app/[locale]` | Pages: home, shop, product (hang tag), account, cart, checkout, orders, legal, owner dashboard (`admin`) |
| `src/app/actions` | Server actions: auth, cart, checkout, admin |
| `src/app/api` | Assistant bridge to the Python service, CSV export |
| `src/lib` | Catalog, pricing (offers), payments, email, i18n, Supabase clients |
| `src/styles` | Design tokens (from `.claude/skills/izz-naskh-design/design-model.yaml`) and base styles |
| `ai/` | Python AI service (FastAPI + OpenAI + Supabase): assistant and product embeddings |
| `supabase/` | `schema.sql` (tables, row-level security, pgvector functions) and `seed.sql` (catalog) |
| `scripts/` | `build_seed.py` (catalog from the old shop), `setup_db.py` (one-step database setup) |
| `e2e/` | Browser tests (Playwright, installed Chrome) |

## Standards

TypeScript strict, ESLint + Prettier + Stylelint; Python PEP 8 / PEP 257 via Ruff; WCAG 2.2 AA; row-level security on every table. Commands are listed in [SETUP.md](SETUP.md#commands).
