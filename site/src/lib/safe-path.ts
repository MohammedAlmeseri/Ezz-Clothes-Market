// -----------------------------
// Same-site paths only, for "?next=" redirects (no open redirects).
// Browsers drop tabs and newlines from URLs, so "/\t/evil.com" becomes
// "//evil.com"; whitespace and backslashes are refused for that reason.
// -----------------------------
export function safePath(value: unknown, fallback: string): string {
  return typeof value === "string" && /^\/(?![/\\])[^\s\\]*$/.test(value) ? value : fallback;
}
