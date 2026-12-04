// -----------------------------
// Tests for the offer pricing. Run with: npm test
// -----------------------------
import { test } from "node:test";
import assert from "node:assert/strict";
import { priceOrder } from "./pricing.ts";

test("no offer: total is the plain sum", () => {
  const result = priceOrder([{ price: 760, quantity: 2, offer: null }]);
  assert.deepEqual(result, { subtotal: 1520, discount: 0, total: 1520, bundles: {} });
});

test("three tees at 350 become 1000", () => {
  const result = priceOrder([{ price: 350, quantity: 3, offer: "three_for_1000" }]);
  assert.equal(result.total, 1000);
  assert.equal(result.discount, 50);
  assert.deepEqual(result.bundles, { three_for_1000: 1 });
});

test("a fourth tee keeps its own price", () => {
  const result = priceOrder([{ price: 350, quantity: 4, offer: "three_for_1000" }]);
  assert.equal(result.total, 1350);
});

test("four-pack offer needs four pieces", () => {
  const three = priceOrder([{ price: 350, quantity: 3, offer: "four_for_1000" }]);
  const four = priceOrder([{ price: 350, quantity: 4, offer: "four_for_1000" }]);
  assert.equal(three.discount, 0);
  assert.equal(four.total, 1000);
});

test("offers are counted separately and mixed lines share an offer", () => {
  const result = priceOrder([
    { price: 350, quantity: 2, offer: "three_for_1000" },
    { price: 350, quantity: 1, offer: "three_for_1000" },
    { price: 350, quantity: 4, offer: "four_for_1000" },
    { price: 760, quantity: 1, offer: null },
  ]);
  assert.equal(result.total, 1000 + 1000 + 760);
  assert.deepEqual(result.bundles, { three_for_1000: 1, four_for_1000: 1 });
});

test("a bundle that would cost more than its pieces is not applied", () => {
  const result = priceOrder([{ price: 300, quantity: 3, offer: "three_for_1000" }]);
  assert.equal(result.discount, 0);
  assert.equal(result.total, 900);
});
