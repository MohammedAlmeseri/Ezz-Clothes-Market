// -----------------------------
// 404 page in the visitor's language.
// -----------------------------
import Link from "next/link";
import { locale as rootLocale } from "next/root-params";
import { DEFAULT_LOCALE, getDictionary, isLocale } from "@/lib/i18n";

export default async function NotFound() {
  const value = (await rootLocale()) ?? DEFAULT_LOCALE;
  const locale = isLocale(value) ? value : DEFAULT_LOCALE;
  const t = getDictionary(locale);
  return (
    <div className="container empty">
      <h1>{t.errors.notFoundTitle}</h1>
      <p className="muted">{t.errors.notFoundText}</p>
      <Link href={`/${locale}/shop`} className="btn btn-primary">
        {t.errors.backToShop}
      </Link>
    </div>
  );
}
