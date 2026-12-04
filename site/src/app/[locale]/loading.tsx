// -----------------------------
// Shown while a page loads: the brass rule draws across, and screen
// readers hear "Loading" in the page's language. No skeleton boxes.
// -----------------------------
import { locale as rootLocale } from "next/root-params";
import { DEFAULT_LOCALE, getDictionary, isLocale } from "@/lib/i18n";
import styles from "./loading.module.css";

export default async function Loading() {
  const value = (await rootLocale()) ?? DEFAULT_LOCALE;
  const t = getDictionary(isLocale(value) ? value : DEFAULT_LOCALE);
  return (
    <div className={`container ${styles.wrap}`} role="status" aria-label={t.meta.loading}>
      <span className={styles.line} />
    </div>
  );
}
