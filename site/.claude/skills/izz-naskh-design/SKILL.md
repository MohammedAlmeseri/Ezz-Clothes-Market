---
name: izz-naskh-design
description: "This skill should be used when the user explicitly says 'IZZ Naskh style', 'IZZ Naskh design', '/izz-naskh-design', or directly asks to use/apply the IZZ Naskh design system. NEVER trigger automatically for generic UI or design tasks."
version: 1.0.0
allowed-tools: [Read, Write, Edit, Glob, Grep]
---

# IZZ Naskh design language

## 1. Philosophy

A well-printed book for a clothing shop. Paper, ink and one burgundy, with a brass rule that marks what matters. The name عز means dignity, so the language earns it through restraint: the clothes carry the colour and the page stays calm. Lineage: Naskh book typography, signet seals, paper hang tags. The tension: classic, literary type selling oversize streetwear.

All values live in `design-model.yaml`; `references/tokens.md` lists them, and the site's `src/styles/tokens.css` implements them.

## 2. Principles

1. **Type carries the brand.** Hierarchy comes from Amiri size and the brass rule, never from colour blocks or icons.
2. **One burgundy, used rarely.** Burgundy marks the primary action, prices and the hang tag. Nothing else is burgundy.
3. **Brass is a line, never a fill.** The rule and its diamond are the only brass on a screen, at most twice per screen.
4. **The clothes are the colour.** Product photos sit on calm paper; chrome stays in paper and ink.
5. **Arabic first, mirrored properly.** Right-to-left layout through logical properties; English and Turkish mirror back.
6. **Letters stay joined.** Letter-spacing is 0 everywhere, in every language.

## 3. Craft rules

| Layer | What | Tokens |
|---|---|---|
| Canvas | Page | `--background` |
| Surface | Cards, panels | `--surface1`, hairline `--border` |
| Signal | Primary action, price, tag | `--accent`, `--accent-strong` |
| Ornament | Rule + diamond | `--rule` |

- **Font budget:** Amiri for display only, Noto Naskh Arabic / Noto Serif for reading, Noto Sans Arabic / Noto Sans for controls, figures and the dashboard.
- **Spacing:** 8px grid; space inside a group is smaller than space between groups.
- **Numbers:** Western digits (0 to 9) in all languages, tabular in prices and tables, wrapped in `<bdi>`.
- **Squint test:** blur the screen; only the product photos and one burgundy element should stand out.

## 4. Anti-patterns

- No gradients, glows or coloured shadows.
- No gradient or outlined text.
- No letter-spacing on any text.
- No italic; Arabic has none.
- No brass text on light backgrounds (contrast fails); use `--accent` for text.
- No more than one burgundy fill per screen besides the hang tag.
- No emoji in the interface.
- No border-radius above 16px except colour swatches.
- No looping or bouncy motion; the hang tag swing is the only signature motion.
- No body text under 15px, no input text under 16px.
- No Arabic-Indic digits mixed with Western digits.

## 5. Workflow

1. Read `design-model.yaml`.
2. Use only the CSS custom properties from `src/styles/tokens.css`.
3. Check both `data-theme="light"` and `data-theme="dark"`, in `dir="rtl"` and `dir="ltr"`.
