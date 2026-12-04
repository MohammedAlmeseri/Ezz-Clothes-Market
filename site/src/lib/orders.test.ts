// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { dayBounds } from "./orders.ts";

test("dates become whole Turkish days, anything else is ignored", () => {
  assert.deepEqual(dayBounds("2026-12-01", "2026-12-04"), {
    from: "2026-12-01T00:00:00+03:00",
    to: "2026-12-04T23:59:59.999+03:00",
  });
  assert.deepEqual(dayBounds("", undefined), { from: undefined, to: undefined });
  // Not a plain date (could be an injection attempt): dropped, not passed to the query.
  assert.deepEqual(dayBounds("2026-12-01' or 1=1", "12/04/2026"), { from: undefined, to: undefined });
});
