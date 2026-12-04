// -----------------------------
// Contact: WhatsApp is the shop's channel.
// -----------------------------
import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";
import { resolveLocale } from "@/lib/i18n/server";
import { WHATSAPP_NUMBER } from "@/lib/env";
import styles from "../info.module.css";

export async function generateMetadata({ params }: PageProps<"/[locale]/contact">): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.contact.title };
}

export default async function ContactPage({ params }: PageProps<"/[locale]/contact">) {
  const { t } = await resolveLocale(params);
  const whatsapp = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(t.contact.whatsappMessage)}`;
  return (
    <div className={`container ${styles.page}`}>
      <header className="page-head">
        <h1>{t.contact.title}</h1>
        <div className="rule" aria-hidden>
          <span />
        </div>
      </header>
      <div className={`card panel ${styles.contact}`}>
        <p>{t.contact.text}</p>
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
          <MessageCircle size={18} strokeWidth={1.5} aria-hidden />
          {t.contact.whatsapp}
        </a>
        <p className="caption">
          <bdi dir="ltr">+{WHATSAPP_NUMBER}</bdi>
        </p>
      </div>
    </div>
  );
}
