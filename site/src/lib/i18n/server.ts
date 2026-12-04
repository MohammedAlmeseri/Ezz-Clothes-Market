// -----------------------------
// Reads and validates the [locale] route segment in pages and layouts.
// -----------------------------
import "server-only";
import { notFound } from "next/navigation";
import { getDictionary, isLocale, type Locale } from "./index";

export async function resolveLocale(params: Promise<{ locale: string }>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { locale: locale as Locale, t: getDictionary(locale as Locale) };
}
