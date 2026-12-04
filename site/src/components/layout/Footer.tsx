// -----------------------------
// Footer: logo, help and legal links.
// -----------------------------
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { fill, type Dictionary, type Locale } from "@/lib/i18n";
import { WHATSAPP_NUMBER } from "@/lib/env";
import styles from "./Footer.module.css";

export function Footer({ locale, t }: { locale: Locale; t: Dictionary }) {
  const legal = [
    { slug: "privacy", label: t.legal.privacy },
    { slug: "distance-sales", label: t.legal.distanceSales },
    { slug: "returns", label: t.legal.returns },
    { slug: "terms", label: t.legal.terms },
    { slug: "cookies", label: t.legal.cookies },
  ];
  const whatsapp = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(t.contact.whatsappMessage)}`;

  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.grid}`}>
        <div className={styles.brand}>
          <Logo className={styles.logo} />
          <p className="muted">{t.meta.tagline}</p>
        </div>
        <nav aria-label={t.footer.help} className={styles.col}>
          <h2 className={styles.head}>{t.footer.help}</h2>
          <Link href={`/${locale}/how-to-order`}>{t.nav.howToOrder}</Link>
          <Link href={`/${locale}/contact`}>{t.nav.contact}</Link>
          <a href={whatsapp} rel="noopener noreferrer" target="_blank">
            {t.contact.whatsapp}
          </a>
        </nav>
        <nav aria-label={t.footer.legal} className={styles.col}>
          <h2 className={styles.head}>{t.footer.legal}</h2>
          {legal.map((item) => (
            <Link key={item.slug} href={`/${locale}/legal/${item.slug}`}>
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
      <p className={`container caption ${styles.rights}`}>
        {fill(t.footer.rights, { year: new Date().getFullYear() })}
      </p>
    </footer>
  );
}
