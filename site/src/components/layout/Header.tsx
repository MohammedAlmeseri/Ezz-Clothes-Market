// -----------------------------
// Site header: logo, main links, language, theme, account and order list.
// Links collapse into a menu sheet on small screens.
// -----------------------------
import Link from "next/link";
import { Heart, ShoppingBag, User } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { ThemeToggle } from "./ThemeToggle";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { MobileMenu } from "./MobileMenu";
import { getSessionSummary } from "@/lib/session";
import { plural, type Dictionary, type Locale } from "@/lib/i18n";
import styles from "./Header.module.css";

export async function Header({ locale, t }: { locale: Locale; t: Dictionary }) {
  const session = await getSessionSummary();
  const links = [
    { href: `/${locale}/shop`, label: t.nav.shop },
    { href: `/${locale}/how-to-order`, label: t.nav.howToOrder },
    { href: `/${locale}/contact`, label: t.nav.contact },
    ...(session.isOwner ? [{ href: `/${locale}/admin`, label: t.nav.dashboard }] : []),
  ];

  return (
    <header className={styles.header}>
      <div className={`container ${styles.bar}`}>
        <MobileMenu
          links={links}
          labels={{ menu: t.nav.menu, close: t.nav.closeMenu, account: t.nav.account, signIn: t.nav.signIn }}
          locale={locale}
          signedIn={session.signedIn}
        />

        <Link href={`/${locale}`} className={styles.brand} aria-label={`${t.meta.siteName}, ${t.nav.home}`}>
          <Logo variant="mark" className={styles.mark} title="" />
          <span className={styles.wordmark}>IZZ</span>
        </Link>

        <nav className={styles.nav} aria-label={t.nav.menu}>
          {links.map((link) => (
            <Link key={link.href} href={link.href} className={styles.navLink}>
              {link.label}
            </Link>
          ))}
        </nav>

        <div className={styles.actions}>
          <LocaleSwitcher locale={locale} label={t.nav.language} />
          <ThemeToggle labels={{ toLight: t.nav.themeToLight, toDark: t.nav.themeToDark }} />
          {session.signedIn && (
            <Link href={`/${locale}/favourites`} className="icon-btn" aria-label={t.nav.favourites}>
              <Heart size={20} strokeWidth={1.5} aria-hidden />
            </Link>
          )}
          <Link
            href={session.signedIn ? `/${locale}/account` : `/${locale}/sign-in`}
            className={`icon-btn ${styles.hideSmall}`}
            aria-label={session.signedIn ? t.nav.account : t.nav.signIn}
          >
            <User size={20} strokeWidth={1.5} aria-hidden />
          </Link>
          <Link
            href={`/${locale}/cart`}
            className={`icon-btn ${styles.cart}`}
            aria-label={plural(session.cartCount, locale, t.nav.cartCount)}
            data-cart-target
          >
            <ShoppingBag size={20} strokeWidth={1.5} aria-hidden />
            {session.cartCount > 0 && (
              <span className={styles.count} aria-hidden>
                {session.cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
