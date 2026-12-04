"use client";
// -----------------------------
// Language menu: keeps the current page, swaps the language segment and
// remembers the choice in a cookie (the proxy reads it on later visits).
// -----------------------------
import { usePathname, useSearchParams } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { Languages } from "lucide-react";
import { LOCALES, LOCALE_NAMES, type Locale } from "@/lib/i18n/config";
import styles from "./Menus.module.css";

export function LocaleSwitcher({ locale, label }: { locale: Locale; label: string }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  function hrefFor(target: Locale) {
    const rest = pathname.split("/").slice(2).join("/");
    return `/${target}${rest ? `/${rest}` : ""}${search ? `?${search}` : ""}`;
  }

  return (
    <DropdownMenu.Root dir={locale === "ar" ? "rtl" : "ltr"}>
      <DropdownMenu.Trigger className="icon-btn" aria-label={`${label}: ${LOCALE_NAMES[locale]}`}>
        <Languages size={20} strokeWidth={1.5} aria-hidden />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className={styles.menu} align="end" sideOffset={6}>
          {LOCALES.map((target) => (
            <DropdownMenu.Item key={target} asChild>
              <a
                href={hrefFor(target)}
                lang={target}
                className={styles.item}
                aria-current={target === locale ? "true" : undefined}
                onClick={() => {
                  document.cookie = `locale=${target}; path=/; max-age=31536000; samesite=lax`;
                }}
              >
                {LOCALE_NAMES[target]}
              </a>
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
