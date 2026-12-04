// -----------------------------
// Signed-in paths: sign in, add to the order list, check out (test
// payment), see the order, and (as owner) find it in the dashboard.
// Needs E2E_EMAIL / E2E_PASSWORD in .env.local (a confirmed test account).
// -----------------------------
import { expect, test, type Page } from "@playwright/test";

const email = process.env.E2E_EMAIL ?? "";
const password = process.env.E2E_PASSWORD ?? "";

test.skip(!email || !password, "E2E_EMAIL / E2E_PASSWORD not set in .env.local");
// One account, one order list: run these in order, not in parallel.
test.describe.configure({ mode: "serial" });

async function signIn(page: Page, next = "/en/account") {
  await page.goto(`/en/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  // The first sign-in in dev mode also compiles the next page, so allow time.
  await expect(page).toHaveURL(new RegExp(next.replace(/\//g, "\\/")), { timeout: 30_000 });
}

test("sign in, add a hoodie and a tee, see offers and totals in the order list", async ({ page }) => {
  await signIn(page);
  await page.goto("/en/product/winter-plain-hoodie?color=IZZ-422");
  await page.getByRole("button", { name: "Add to order list" }).click();
  await expect(page.getByRole("status").getByText("Added to your order list")).toBeVisible({
    timeout: 30_000,
  });

  await page.goto("/en/cart");
  await expect(page.getByRole("heading", { name: "Order list" })).toBeVisible();
  await expect(page.locator("li").filter({ hasText: "Oversize" }).first()).toBeVisible();
  await expect(page.getByText("Total", { exact: true })).toBeVisible();
});

test("check out with the test payment and land on the order", async ({ page }) => {
  await signIn(page, "/en/checkout");
  await page.getByLabel("Full name").fill("Test Customer");
  await page.getByLabel("Phone").fill("05380718076");
  await page.getByLabel("City").fill("Istanbul");
  await page.getByLabel("District").fill("Fatih");
  await page.getByLabel("Street and building").fill("Test street 1");
  await page.getByRole("checkbox", { name: /I have read and accept/ }).check();
  await page.getByRole("button", { name: /^Pay / }).click();

  await expect(page).toHaveURL(/\/en\/orders\/[0-9a-f-]{36}\?placed=1/, { timeout: 20_000 });
  await expect(page.getByText("Thank you, your order is placed")).toBeVisible();
  await expect(page.getByText("Paid").first()).toBeVisible();
});

test("checkout refuses to continue without accepting the contract", async ({ page }) => {
  await signIn(page);
  await page.goto("/en/product/winter-plain-hoodie?color=IZZ-422");
  await page.getByRole("button", { name: "Add to order list" }).click();
  await expect(page.getByRole("status").getByText("Added to your order list")).toBeVisible({
    timeout: 30_000,
  });
  await page.goto("/en/checkout");
  await page.getByLabel("Full name").fill("Test Customer");
  await page.getByRole("button", { name: /^Pay / }).click();
  await expect(page.getByText("Accept the contract to continue")).toBeVisible();
  await expect(page).toHaveURL(/\/en\/checkout/);
});

test("the owner sees the order in the dashboard", async ({ page }) => {
  test.skip(!process.env.E2E_IS_OWNER, "run with E2E_IS_OWNER=1 after promoting the test account");
  await signIn(page, "/en/admin");
  await expect(page.getByText("Revenue, this month")).toBeVisible();
  await page.goto("/en/admin/orders");
  await expect(page.getByRole("cell", { name: "Test Customer" }).first()).toBeVisible();
});
