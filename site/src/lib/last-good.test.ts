// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { withLastGood } from "./last-good.ts";

test("serves the last good copy when a later load fails", async () => {
  let fail = false;
  let version = 0;
  const load = withLastGood("test", async (id: number) => {
    if (fail) throw new Error("database down");
    version += 1;
    return `${id}:v${version}`;
  });
  const quiet = console.error;
  console.error = () => {}; // the fallback logs; keep test output clean
  try {
    assert.equal(await load(1), "1:v1");
    fail = true;
    assert.equal(await load(1), "1:v1"); // stale copy instead of an error
    await assert.rejects(load(2), /database down/); // nothing good yet for these arguments
    fail = false;
    assert.equal(await load(1), "1:v2"); // fresh again once the load works
  } finally {
    console.error = quiet;
  }
});
