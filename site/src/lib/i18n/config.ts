// -----------------------------
// Languages: Arabic first (right to left), English and Turkish.
// -----------------------------

export const LOCALES = ["ar", "en", "tr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ar";

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/** Text direction for the <html dir> attribute. */
export function dirOf(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}

/**
 * Intl locale tags. Arabic forces Western digits (latn) so numbers read
 * the same in all three languages, as the design system requires.
 */
export const INTL_TAG: Record<Locale, string> = {
  ar: "ar-u-nu-latn",
  en: "en-GB",
  tr: "tr-TR",
};

/** Native names for the language switcher. */
export const LOCALE_NAMES: Record<Locale, string> = {
  ar: "العربية",
  en: "English",
  tr: "Türkçe",
};
