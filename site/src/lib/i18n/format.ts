// -----------------------------
// Number, price and date formatting through Intl, per language.
// -----------------------------
import { INTL_TAG, type Locale } from "./config";

/** "760 ₺" style price, whole lira, Western digits. */
export function formatPrice(amount: number, locale: Locale): string {
  return new Intl.NumberFormat(INTL_TAG[locale], {
    style: "currency",
    currency: "TRY",
    currencyDisplay: "narrowSymbol", // "₺", not "TRY" (Arabic defaults to the code)
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(INTL_TAG[locale]).format(value);
}

export function formatPercent(value: number, locale: Locale): string {
  return new Intl.NumberFormat(INTL_TAG[locale], {
    style: "percent",
    maximumFractionDigits: 0,
    signDisplay: "exceptZero",
  }).format(value);
}

export function formatDate(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(INTL_TAG[locale], { dateStyle: "medium" }).format(new Date(iso));
}

export function formatDateTime(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(INTL_TAG[locale], {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function formatMonth(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(INTL_TAG[locale], { month: "short", year: "numeric" }).format(new Date(iso));
}

/** Plural forms for one message; languages use different subsets (Arabic uses all six). */
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

/** Marks an object in a dictionary as plural forms (keeps the type open for every language). */
export const forms = (value: PluralForms): PluralForms => value;

/** Picks the plural form, e.g. plural(3, "en", { one: "# colour", other: "# colours" }). */
export function plural(count: number, locale: Locale, choices: PluralForms): string {
  const rule = new Intl.PluralRules(INTL_TAG[locale]).select(count);
  return (choices[rule] ?? choices.other).replace("#", formatNumber(count, locale));
}

/** Replaces {name} placeholders in a message. */
export function fill(message: string, values: Record<string, string | number>): string {
  return message.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));
}
