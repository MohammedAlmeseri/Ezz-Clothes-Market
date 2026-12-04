// -----------------------------
// Browser tests. Uses the Chrome already installed on this computer
// (no browser download). Start the store first (open-store.bat or
// `npm run dev`), with the Supabase keys and catalog in place.
// -----------------------------
import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

// Test account and keys come from .env.local (never committed).
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  testDir: "./e2e",
  // One test at a time with room to spare: the dev server compiles each page on first visit.
  workers: 1,
  timeout: 90_000,
  reporter: [["list"], ["html", { outputFolder: "tests/report", open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    channel: "chrome",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "phone", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
});
