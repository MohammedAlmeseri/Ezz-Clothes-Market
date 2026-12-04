"use client";
// -----------------------------
// Shown when a page fails to load (for example the database is
// unreachable). Offers a retry, in the page's language.
// -----------------------------
import { useEffect, useSyncExternalStore } from "react";
import { getDictionary, isLocale } from "@/lib/i18n";

const noSubscribe = () => () => {};
const pageLang = () => document.documentElement.lang;

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const lang = useSyncExternalStore(noSubscribe, pageLang, () => "ar");
  const t = getDictionary(isLocale(lang) ? lang : "ar");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container empty">
      <h1>{t.errors.genericTitle}</h1>
      <p className="muted">{t.errors.genericText}</p>
      <button type="button" className="btn btn-primary" onClick={reset}>
        {t.errors.retry}
      </button>
    </div>
  );
}
