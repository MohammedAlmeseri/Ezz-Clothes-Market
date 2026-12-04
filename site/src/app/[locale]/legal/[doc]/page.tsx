// -----------------------------
// Legal pages (draft text, clearly marked until reviewed).
// -----------------------------
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LEGAL, LEGAL_SLUGS, type LegalSlug } from "@/lib/legal-content";
import { resolveLocale } from "@/lib/i18n/server";
import type { Dictionary } from "@/lib/i18n";
import styles from "../../info.module.css";

const TITLE_KEY: Record<LegalSlug, keyof Dictionary["legal"]> = {
  privacy: "privacy",
  "distance-sales": "distanceSales",
  returns: "returns",
  terms: "terms",
  cookies: "cookies",
};

function isLegalSlug(value: string): value is LegalSlug {
  return (LEGAL_SLUGS as readonly string[]).includes(value);
}

export async function generateMetadata({ params }: PageProps<"/[locale]/legal/[doc]">): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  const { doc } = await params;
  return isLegalSlug(doc) ? { title: t.legal[TITLE_KEY[doc]] } : {};
}

export default async function LegalPage({ params }: PageProps<"/[locale]/legal/[doc]">) {
  const { locale, t } = await resolveLocale(params);
  const { doc } = await params;
  if (!isLegalSlug(doc)) notFound();

  return (
    <div className={`container ${styles.page}`}>
      <header className="page-head">
        <h1>{t.legal[TITLE_KEY[doc]]}</h1>
      </header>
      <p className={styles.draft} role="note">
        {t.legal.draft}
      </p>
      <article className={`section ${styles.legal}`}>
        {LEGAL[doc][locale].map((section) => (
          <section key={section.heading} className="stack">
            <h2>{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </section>
        ))}
      </article>
    </div>
  );
}
