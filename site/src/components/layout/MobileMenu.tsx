"use client";
// -----------------------------
// Menu sheet for small screens (Radix Dialog: focus trap, Escape closes,
// focus returns to the button).
// -----------------------------
import Link from "next/link";
import { useState } from "react";
import { Dialog } from "radix-ui";
import { Menu, X } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import styles from "./Menus.module.css";

interface Props {
  links: { href: string; label: string }[];
  labels: { menu: string; close: string; account: string; signIn: string };
  locale: Locale;
  signedIn: boolean;
}

export function MobileMenu({ links, labels, locale, signedIn }: Props) {
  const [open, setOpen] = useState(false);
  const all = [
    ...links,
    signedIn
      ? { href: `/${locale}/account`, label: labels.account }
      : { href: `/${locale}/sign-in`, label: labels.signIn },
  ];

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className={`icon-btn ${styles.menuButton}`} aria-label={labels.menu}>
        <Menu size={22} strokeWidth={1.5} aria-hidden />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={styles.sheet}
          dir={locale === "ar" ? "rtl" : "ltr"}
          aria-describedby={undefined}
        >
          <div className={styles.sheetHead}>
            <Dialog.Title className={styles.sheetTitle}>{labels.menu}</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label={labels.close}>
              <X size={22} strokeWidth={1.5} aria-hidden />
            </Dialog.Close>
          </div>
          <nav className={styles.sheetNav}>
            {all.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={styles.sheetLink}
                onClick={() => setOpen(false)}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
