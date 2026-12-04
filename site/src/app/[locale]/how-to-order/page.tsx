// -----------------------------
// How to order: four steps and the WhatsApp help line.
// -----------------------------
import type { Metadata } from "next";
import { resolveLocale } from "@/lib/i18n/server";
import { WHATSAPP_NUMBER } from "@/lib/env";
import styles from "../info.module.css";

export async function generateMetadata({ params }: PageProps<"/[locale]/how-to-order">): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.howToOrder.title };
}

export default async function HowToOrderPage({ params }: PageProps<"/[locale]/how-to-order">) {
  const { t } = await resolveLocale(params);
  const whatsapp = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(t.contact.whatsappMessage)}`;
  return (
    <div className={`container ${styles.page}`}>
      <header className="page-head">
        <h1>{t.howToOrder.title}</h1>
        <div className="rule" aria-hidden>
          <span />
        </div>
      </header>
      <ol className={styles.steps}>
        {t.howToOrder.steps.map((step, i) => (
          <li key={step.title} className={styles.step}>
            <span className={styles.number} aria-hidden>
              {i + 1}
            </span>
            <div>
              <h2 className={styles.stepTitle}>{step.title}</h2>
              <p className="muted">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className={styles.help}>
        {t.howToOrder.help}{" "}
        <a href={whatsapp} target="_blank" rel="noopener noreferrer">
          {t.contact.whatsapp}
        </a>
      </p>
    </div>
  );
}
