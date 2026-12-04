// -----------------------------
// Add a product: details in three languages and its first colour.
// Photos are added on the edit page it opens next.
// -----------------------------
import Link from "next/link";
import { NewProductForm } from "@/components/admin/AdminForms";
import { resolveLocale } from "@/lib/i18n/server";
import styles from "../../admin.module.css";

export default async function NewProduct({ params }: PageProps<"/[locale]/admin/products/new">) {
  const { locale, t } = await resolveLocale(params);
  return (
    <>
      <header className={styles.head}>
        <div>
          <p className="caption">
            <Link href={`/${locale}/admin/products`}>{t.admin.backToProducts}</Link>
          </p>
          <h1>{t.admin.newProductTitle}</h1>
        </div>
      </header>
      <section className={`${styles.panel} ${styles.narrowPanel}`}>
        <NewProductForm locale={locale} t={t} />
      </section>
    </>
  );
}
