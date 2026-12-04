# IZZ / عز — Project goal

Rebuild the IZZ clothing shop as a full online store: redesigned in the **C2 Naskh** identity, with accounts, online payment, an owner dashboard and AI-powered discovery.

- **Reference copy of the current site:** `izz-original/` (do not edit)
- **Identity drafts:** `identity/presence.html#c2`
- **Customers:** Arabic speakers in Turkey, plus English and Turkish visitors. Prices are in ₺.

---

## Locked decisions

| Topic | Decision |
|---|---|
| Identity | **C2 Naskh**: Amiri lettering with a brass diamond rule. Palette: burgundy `#5A1A24`, paper `#F3EEE6`, brass `#B39C6B`, wine `#6E1F2B` for prices on light. Text in Noto Naskh Arabic |
| Languages | Arabic first (right to left), English and Turkish. One digit system (Western 0–9) |
| Themes | Light and dark |
| Browsing | Open to everyone. An account is needed only to save favourites, add to the order list or check out |
| Guest checkout | **No.** Buying requires an account |
| Payment | Online card payment only, **no cash on delivery**. Provider: **Payoneer (to verify first, see open questions)** |
| Delivery | Cargo company and prices undecided |
| Hosting | **Vercel** (website and server functions) |
| Database, sign-in, files | **Supabase** (Postgres, Auth, Storage for product photos) |
| Email | **Resend** (verification, password reset, order emails) |
| Embeddings and vector search | **OpenAI** embeddings stored in **Supabase pgvector** (built into Supabase, no extra service or fee) |
| Chatbot model | **OpenAI `gpt-6-luna`** |
| Photos | Keep the current photos for now |
| Brand names | Nike, Lacoste, Polo, Tommy Hilfiger and Puma items are genuine; keep the names |
| Logo | Redraw the C2 wordmark as a clean vector before building |

---

## 1. Storefront (existing pages, fully redesigned)

- **Home:** one hero offer, the categories, then products straight away. No long intro.
- **Collection:** filters for category, color, size and price; search; sorting.
- **Product page:** photos, colors, sizes, sold-out sizes disabled, price and offer, add to order list, favourite.
- **How to order** and **Contact** pages (WhatsApp stays as a channel).
- **Offers:** "3 for 1000 ₺" and "4 for 1000 ₺", applied automatically in the cart.
- **Coming soon** items can't be ordered.

## 2. The interactive hang tag (signature motion)

The product view is the C2 hang tag, brought to life:
- `‹ L ›` arrows on the tag change the size. Sold-out sizes are skipped.
- Picking a color recolors the whole tag and swaps the product photo.
- Price and offer update on the tag as choices change.
- Smooth tag animation (swing in, flip on change). It falls back to plain fades for users who turn motion off.
- Works by touch, mouse and keyboard.

## 3. Accounts

- Sign up with email and password, with email verification.
- Sign in, sign out, forgot or reset password.
- Profile: name, phone, saved delivery addresses.
- Favourites list and order history.
- **Delete account**: removes personal data. Order records are kept only as long as Turkish law requires.

## 4. Cart, checkout and payment

- Order list (cart) saved to the account, so it survives refresh and works across devices.
- Checkout: address, phone, delivery option, order summary with offers applied.
- **Online card payment** through the chosen provider (Payoneer, once confirmed). No cash on delivery.
- Signed-in users only. No guest checkout.
- Prices and offers recalculated on the server, never trusted from the browser.
- Order confirmation page, plus an email in the customer's language.
- Order statuses: received → paid → preparing → shipped → delivered, plus cancelled or refunded.
- Customers see their order status in their account.

## 5. Owner dashboard

- **Overview:** revenue, orders, units sold and average order value, for this month vs last month.
- **Charts:** revenue over time and a month-by-month comparison.
- **Ranking:** best-selling products and colors.
- **Orders:** a list with search and filter by status or date.
- **Order detail:** customer name, phone (with a one-tap WhatsApp link), email, delivery address, items, sizes, payment status. Change the status, add a note.
- **Products:** add or edit items, prices, offers, colors, sizes, stock, photos and "coming soon", in all three languages. No code needed.
- **Stock:** marks items sold out automatically, with a low-stock warning.
- **Export:** download orders as CSV.
- **Access:** owner only, with a strong password and two-step login.

## 6. AI recommendations ("For you" category)

- Each product gets an embedding (OpenAI embeddings model) from its name, description, color and category in all languages. These are stored once in **Supabase (pgvector)**, and updated when a product changes.
- Each product click is saved as an event for that user. Clicks aren't embedded again; the product's stored embedding is reused.
- A user's taste is the average of the products they clicked recently, weighted toward newer clicks. The database returns the closest products, excluding sold-out items and ones already seen.
- A new **"For you" / "مختار لك"** row appears on the home page for signed-in users. Visitors and new users see best sellers instead.
- A **"Similar items"** row appears on each product page.

## 7. AI shopping assistant (chatbot)

- Runs on OpenAI `gpt-6-luna`, which OpenAI positions as its efficient model for high-volume tasks.
- A chat panel in Arabic, English or Turkish.
- Example: "a brown modern jacket with aura" → the assistant searches the product vectors in Supabase with filters for color, category, size and price.
- Results show as swipeable product cards inside the chat, each with a "view" and an "add to order list" button.
- **Tools the assistant can use:**
  - search products
  - show product cards
  - check a size or stock
  - explain an offer
  - check the signed-in user's order status
- **Limits:**
  - It only recommends real products in stock.
  - It never invents prices.
  - It asks before adding anything to the cart.
  - It hands off to WhatsApp for anything it can't do.

## 8. Design and motion

- Built entirely on the C2 tokens: colors, fonts and spacing for both light and dark.
- Thoughtful motion: page transitions, a card lift on hover, add-to-list feedback, the hang tag. No looping or bouncy effects.
- Consistent product photos: one background and one crop, compressed.

---

## Essentials every serious shop needs (added)

- **Legal (Turkey):**
  - KVKK privacy notice and consent
  - distance sales contract (Mesafeli Satış Sözleşmesi) shown at checkout
  - return and refund policy
  - cookie notice
  - terms of use
- **Emails:** verification, password reset, order confirmation, status updates (shipped and delivered).
- **Security:**
  - hashed passwords, rate-limited login, protection against bots on sign-up
  - HTTPS, secure cookies
  - secret keys only on the server
  - card data handled only by the payment provider
- **Accessibility:** keyboard use, screen-reader labels, readable contrast in both themes, text sizes 16px and up, touch targets of 44px.
- **Performance:**
  - optimized images (WebP or AVIF, lazy loading)
  - fast first load on phones
  - no 1.5 MB product photos
- **SEO and sharing:**
  - page titles and descriptions in each language
  - social preview images, so WhatsApp links look right
  - a sitemap
  - product markup Google can read
- **Analytics:** privacy-friendly page and sales tracking, which also feeds the dashboard.
- **Reliability:** daily database backups, error monitoring, and a staging copy for testing before going live.
- **Empty and error states:** no results, empty cart, payment failed, network lost.
- **Admin safety:** a log of who changed which order or price.

---

## Coding standards

- **Only what was asked.** No extra features, options or "for later" code.
- **Explained and commented.** Each file opens with a short note on what it does. Comments explain *why*, not what the line already says.
- **Sections.** Code inside a file is split into labelled sections with a divider line, for example:

  ```ts
  // -----------------------------
  // Cart: add, remove, totals
  // -----------------------------
  ```

  Python uses `# -----------------------------`, CSS and SQL use their own comment form with the same divider.
- **World standards for each language:**

  | Language | Standard | Enforced with |
  |---|---|---|
  | Python (scripts such as the catalog import) | PEP 8, PEP 257 docstrings, type hints | Ruff |
  | TypeScript / JavaScript | Strict TypeScript, ECMAScript conventions | ESLint + Prettier |
  | SQL (Supabase) | Lowercase snake_case names, one migration file per change, row-level security on every table | Supabase migrations |
  | HTML / CSS | Semantic HTML, logical properties for right-to-left, design tokens for every color and font | Stylelint |
  | Accessibility | WCAG 2.2 AA | Automated checks + keyboard test |
  | Security | OWASP Top 10 | Review before launch |

- **Names:** clear English names for code, never abbreviations nobody would guess.
- **Secrets:** only in Vercel or Supabase environment settings, never in code or the repository.
- **Checked before handing over:** linters pass, and each feature is tried in the browser.

---

## Skills and plugins used to build it

**Installed recently**
- hue
- hallmark
- unslop:unslop
- interface-design:interface-design
- interface-design:design-review
- interface-design:design-deslop
- interfaces:better-typography
- interfaces:better-colors
- interfaces:better-layout
- interfaces:better-motion
- interfaces:better-ui
- interfaces:better-accessibility
- interfaces:better-writing
- interfaces:better-interface
- ponytail:ponytail-review

**Other skills**
- dataviz
- i18n-localization
- nextjs-app-router-patterns
- nextjs-supabase-auth
- typescript-pro
- postgres-best-practices
- rag-implementation
- llm-app-patterns
- payment-integration
- vercel-deployment
- cc-skill-security-review
- playwright-skill
- lint-and-validate
- verification-before-completion
- interfaces:build-design
- kpi-dashboard-design
- radix-ui-design-system
- database-design
- frontend-security-coder
- clean-code
- agent-reach

---

## Project layout and running it locally

- `site/` — the new store (Next.js + TypeScript). Not created yet.
- `identity/` — the identity drafts. `izz-original/` — copy of the current shop.
- **`launch.bat`** — double-click to run everything locally:
  - before `site/` exists, it opens the identity boards (`localhost:5180`) and the current shop copy (`localhost:5181`);
  - once `site/` exists, it installs packages if needed, starts the store and opens it at `http://localhost:3000`.

---

## Suggested build order

0. **Logo:** redraw the C2 wordmark as a clean vector (Arabic, Latin, small mark, header lockup).
1. **Foundation:** Vercel and Supabase setup, design system (C2 tokens, both themes), the three languages, database, product catalog imported from `izz-original/api/catalog`.
2. **Storefront:** redesigned pages, product page with the interactive hang tag.
3. **Accounts:** sign up, sign in, favourites, order list.
4. **Checkout:** payment, emails, order statuses.
5. **Owner dashboard.**
6. **AI recommendations** (OpenAI embeddings + Supabase pgvector).
7. **AI assistant**, built on step 6.
8. **Launch checks:** legal pages, SEO, speed, accessibility, backups.

---

## Open questions

1. **Payoneer must be confirmed before checkout is built.** It is best known for receiving money from abroad. I found no confirmation that it offers a card checkout for a Turkish shop charging customers in ₺. Ask Payoneer directly. If not, iyzico or PayTR are the usual Turkish options (they need a registered business).
2. **Delivery:** cargo company, shipping prices and any free-shipping threshold.
3. **Domain:** the website address.
