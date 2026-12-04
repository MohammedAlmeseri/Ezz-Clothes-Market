# IZZ store: setup

Do this once. Afterwards, double-click **`open-store.bat`** (in the `Ezz عزز` folder) to run everything.

## 1. Create the Supabase project (free)

1. Sign up at supabase.com and create a project (any region near Turkey, for example Frankfurt).
2. Open **Project Settings → API Keys** and copy into `site/.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL` (Project URL)
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (publishable key, starts with `sb_publishable_`)
   - `SUPABASE_SECRET_KEY` (secret key, starts with `sb_secret_`; never share it)
3. Click **Connect → Session pooler**, copy the connection string, put your database password in it, and paste it as `SUPABASE_DB_URL`.

## 2. Create the tables and load the catalog

From the `site` folder:

```
ai\.venv\Scripts\python scripts\setup_db.py
```

This runs `supabase/schema.sql` and `supabase/seed.sql` (21 products, 85 colours). It is safe to run again.

Or paste both files into the Supabase **SQL Editor** and press Run.

## 3. Email links

In Supabase **Authentication → URL Configuration**:
- Site URL: `http://localhost:3000` (later the real domain)
- Redirect URLs: add `http://localhost:3000/auth/confirm` (and the real domain's `/auth/confirm`)

## 4. Become the owner

1. Run the store (`open-store.bat`), sign up with your email and confirm it.
2. Then, from `site`: `ai\.venv\Scripts\python scripts\setup_db.py --owner you@example.com`
3. Reload: the header shows **Dashboard**.
4. Open it: the first time it asks you to set up **two-step login**. Scan the QR code with an
   authenticator app (Google Authenticator, Microsoft Authenticator or 1Password) and enter the
   6-digit code. After that, every dashboard visit asks for the current code. The database
   itself refuses owner data without it (`supabase/migrations/003_owner_two_step.sql`).
5. Lost the phone with the app? In the Supabase dashboard open **Authentication → Users →**
   your account, delete its MFA factor, and set two-step up again on your next visit.

New products added in the dashboard need their AI vectors for "For you" and the assistant:
run `npm run embed` after adding them.

## 5. AI (optional)

- `OPENAI_API_KEY` in `.env.local` (or already set on this computer).
- Create the product vectors once, and after editing products: `npm run embed`
- The assistant runs in the Python service that `open-store.bat` starts (port 8000).

## 6. Put it online (GitHub, then Vercel)

The repository is the `Ezz عزز` folder. `.gitignore` keeps out `.env.local`, `node_modules`,
the Python environment and the copy of the old shop (`izz-original`).

**a. Push to GitHub.** Create an empty **private** repository on github.com (no README), then
from the `Ezz عزز` folder:

```
git remote add origin https://github.com/YOUR-NAME/izz-store.git
git push -u origin main
```

**b. Database region.** The Supabase project is in Sydney; the store runs in Frankfurt
(`vercel.json`, `fra1`), closest to Turkey. Each page that reads the database then waits for
Sydney. Best before launch: create the Supabase project in **Frankfurt (eu-central-1)**, run
step 2 again against it, and use its keys below. If Supabase stays in Sydney, change both
`vercel.json` files to `"regions": ["syd1"]`.

**c. AI service (deploy first, the store needs its address).** On vercel.com: Add New →
Project → import the repository → **Root Directory: `site/ai`** (FastAPI is detected).
Environment variables:

| Name | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Same as `.env.local` |
| `OPENAI_API_KEY`, `OPENAI_CHAT_MODEL`, `OPENAI_EMBEDDING_MODEL` | Same as `.env.local` |
| `AI_SERVICE_TOKEN` | A new long random text (not the local one); the store gets the same |

Deploy, then open `https://<its-address>/health`: it should show `{"ok":true,"ai":true}`.

**d. Store.** Add New → Project → same repository → **Root Directory: `site`** (Next.js is
detected). Environment variables:

| Name | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | Same as `.env.local` (mark the secret key **Sensitive**) |
| `AI_SERVICE_URL` | The AI project's address from step c, `https://…vercel.app` |
| `AI_SERVICE_TOKEN` | The same value as in step c |
| `NEXT_PUBLIC_SITE_URL` | The real domain once you add one; until then leave it out (the Vercel address is used) |
| `NEXT_PUBLIC_WHATSAPP_NUMBER`, `SHIPPING_FEE` | Same as `.env.local` |
| `RESEND_API_KEY`, `EMAIL_FROM` | Once the sending domain is verified in Resend |
| `PAYMENT_PROVIDER` | `test` until the real provider is connected (see below) |

Not online: `SUPABASE_DB_URL` and the `E2E_…` test account stay on this computer.

**e. Sign-up links.** In Supabase **Authentication → URL Configuration**, set the Site URL to
the store's address and add `https://<store-address>/auth/confirm` to the Redirect URLs.
Without this, confirmation and reset emails don't bring people back to the store.

**f. Check it.** Open the store, sign up, confirm the email, ask the assistant something.

After that, every push to `main` redeploys both projects; other branches get preview addresses.

### Before taking real orders

| Item | Where |
|---|---|
| Payments | The test provider refuses to run online, so checkout fails until Payoneer (or iyzico/PayTR) is connected and `PAYMENT_PROVIDER` is changed. For a private demo only, `ALLOW_TEST_PAYMENTS=true` marks orders paid without taking money |
| Email | `RESEND_API_KEY` and a verified sending domain in `EMAIL_FROM` |
| Legal pages | Fill the `[BRACKETED]` business details in `src/lib/legal-content.ts` and have them reviewed |
| Delivery | Set `SHIPPING_FEE` once the cargo company is chosen |

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Store only (port 3000) |
| `npm run ai` | Python AI service only (port 8000) |
| `npm run lint` / `npm run typecheck` | ESLint + Stylelint / TypeScript |
| `npm test` | Offer-pricing tests |
| `npm run test:ai` | Python tests (`ai/tests`) |
| `npm run test:e2e` | Browser tests (needs the store running with Supabase) |
| `npm run embed` | Create or refresh product vectors |
