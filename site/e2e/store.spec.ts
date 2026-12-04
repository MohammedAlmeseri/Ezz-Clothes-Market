// -----------------------------
// End-to-end checks of the main customer paths.
// -----------------------------
import { expect, test } from "@playwright/test";

// -----------------------------
// Language and direction
// -----------------------------
test("the root redirects to a language and Arabic is right-to-left", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/(ar|en|tr)$/);
  await page.goto("/ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
});

test("English pages are left-to-right", async ({ page }) => {
  await page.goto("/en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

// -----------------------------
// Home: the deck and the shop by category
// -----------------------------
test("a piece behind the deck comes to the front instead of opening", async ({ page }) => {
  await page.goto("/en");
  const deck = page.getByRole("group", { name: "Pieces from the collection" });
  const back = deck.getByRole("link", { name: /^Bring .+ to the front$/ }).first();
  const name = (await back.getAttribute("aria-label"))!.replace(/^Bring (.+) to the front$/, "$1");
  // Keyboard activation, so the overlapping front card can't catch the click.
  await back.focus();
  await page.keyboard.press("Enter");
  await expect(deck.getByRole("link", { name: `${name}, open the piece` })).toBeVisible();
  await expect(page).toHaveURL(/\/en$/);
});

test("category chips show one category and colour dots change the card's link", async ({ page }) => {
  await page.goto("/en");
  const chips = page.getByRole("group", { name: "Shop by category" });
  await chips.getByRole("button", { name: /^Hoodies/ }).click();
  await expect(page.getByRole("heading", { level: 3, name: "Hoodies" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "Sweatpants" })).toBeHidden();

  const card = page.locator("section[aria-labelledby='cat-hoodie'] article").first();
  const link = card.getByRole("link").first(); // the photo link (a "+N colours" link may follow)
  const before = await link.getAttribute("href");
  await card.getByRole("button", { pressed: false }).first().click();
  await expect(link).not.toHaveAttribute("href", before ?? "");
});

// -----------------------------
// Shop and filters
// -----------------------------
test("the shop lists products and a category filter narrows them", async ({ page }) => {
  await page.goto("/en/shop");
  const cards = page.locator("article");
  await expect(cards.first()).toBeVisible();
  const all = await cards.count();
  await page.goto("/en/shop?category=hoodie");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoodies");
  expect(await cards.count()).toBeLessThan(all);
});

test("a category chip filters the shop straight away", async ({ page }) => {
  await page.goto("/en/shop");
  await page.locator("label", { hasText: "Hoodies" }).first().click();
  await expect(page).toHaveURL(/category=hoodie/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoodies");
});

// -----------------------------
// The hang tag
// -----------------------------
test("the hang tag changes size and recolours with the colour choice", async ({ page }) => {
  await page.goto("/en/product/winter-plain-hoodie");
  const tag = page.getByRole("group", { name: /Product tag/ });
  await expect(tag).toBeVisible();

  const size = tag.locator("output");
  const before = await size.textContent();
  await tag.getByRole("button", { name: "Larger size" }).click();
  await expect(size).not.toHaveText(before ?? "");

  const colourBefore = await tag.evaluate((el) => getComputedStyle(el).backgroundColor);
  // Pick a colour other than the one shown.
  await tag.locator("input[type=radio]:not(:checked)").first().check({ force: true });
  await expect.poll(() => tag.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(colourBefore);
  await expect(page).toHaveURL(/color=/);
});

test("on phones the buy button is pinned to the bottom of the product page", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 960, "phones only");
  await page.goto("/en/product/winter-plain-hoodie");
  const bar = page.locator("[data-buy-bar]");
  await expect(bar).toBeVisible();
  await expect(bar.getByRole("link", { name: "Sign in to add" })).toBeVisible();
  // Still on screen after scrolling to the bottom.
  await page.mouse.wheel(0, 4000);
  await expect(bar).toBeInViewport();
});

// -----------------------------
// Accounts
// -----------------------------
test("the new password field shows the rule ticking and can be revealed", async ({ page }) => {
  await page.goto("/en/sign-up");
  const password = page.getByLabel("Password", { exact: true });
  const rule = page.getByText("At least 8 characters");
  await password.fill("short");
  await expect(rule).not.toHaveAttribute("data-met");
  await password.fill("long enough");
  await expect(rule).toHaveAttribute("data-met", "true");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
});

test("the dashboard sends signed-out visitors to sign in and shows them nothing", async ({ page }) => {
  await page.goto("/en/admin");
  await expect(page).toHaveURL(/\/en\/sign-in\?next=%2Fen%2Fadmin/);
  await expect(page.getByRole("navigation", { name: "Dashboard" })).toHaveCount(0);
});

test("protected pages send signed-out visitors to sign in and back", async ({ page }) => {
  await page.goto("/en/cart");
  await expect(page).toHaveURL(/\/en\/sign-in\?next=%2Fen%2Fcart/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("sign-in shows field errors without leaving the page", async ({ page }) => {
  await page.goto("/en/sign-in");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Enter an email like name@example.com")).toBeVisible();
});

// -----------------------------
// Theme
// -----------------------------
test("the theme switch toggles dark mode and remembers it", async ({ page }) => {
  await page.goto("/en");
  const html = page.locator("html");
  const start = await html.getAttribute("data-theme");
  await page.getByRole("button", { name: /Switch to (dark|light) theme/ }).click();
  await expect(html).not.toHaveAttribute("data-theme", start ?? "");
  await page.reload();
  await expect(html).not.toHaveAttribute("data-theme", start ?? "");
});
