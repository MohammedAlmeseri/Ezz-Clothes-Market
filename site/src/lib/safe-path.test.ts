// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { safePath } from "./safe-path.ts";

test("only same-site paths pass; tricks that leave the site fall back", () => {
  assert.equal(safePath("/ar/account?tab=1", "/ar"), "/ar/account?tab=1");
  for (const bad of [
    "//evil.com",
    "/\\evil.com",
    "/\t/evil.com",
    "/\n/evil.com",
    "https://evil.com",
    "",
    null,
  ]) {
    assert.equal(safePath(bad, "/ar"), "/ar", JSON.stringify(bad));
    // Whatever passes must stay on the site once a browser resolves it.
    assert.equal(new URL(safePath(bad, "/ar"), "https://izz.test").host, "izz.test");
  }
});
