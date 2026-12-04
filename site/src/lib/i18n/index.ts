// -----------------------------
// Dictionary lookup for server and client code.
// -----------------------------
import ar from "./dictionaries/ar";
import en, { type Dictionary } from "./dictionaries/en";
import tr from "./dictionaries/tr";
import type { Locale } from "./config";

const DICTIONARIES: Record<Locale, Dictionary> = { ar, en, tr };

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}

/** Picks the visitor's language from a stored {ar, en, tr} text, falling back to Arabic. */
export function pick(text: Partial<Record<Locale, string>> | null | undefined, locale: Locale): string {
  return text?.[locale] || text?.ar || text?.en || "";
}

export type { Dictionary };
export * from "./config";
export * from "./format";
