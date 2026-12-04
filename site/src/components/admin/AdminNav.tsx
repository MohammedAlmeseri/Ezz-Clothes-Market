"use client";
// -----------------------------
// Dashboard side menu: marks the current section (aria-current), so the
// highlight and screen readers both know where you are.
// -----------------------------
import Link from "next/link";
import { usePathname } from "next/navigation";

interface Props {
  title: string;
  links: { href: string; label: string; exact?: boolean }[];
  store: { href: string; label: string };
  classes: { nav: string; title: string; link: string; store: string };
}

export function AdminNav({ title, links, store, classes }: Props) {
  const path = usePathname();
  return (
    <nav className={classes.nav} aria-label={title}>
      <p className={classes.title}>{title}</p>
      {links.map((link) => {
        const current = link.exact ? path === link.href : path.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={classes.link}
            aria-current={current ? "page" : undefined}
          >
            {link.label}
          </Link>
        );
      })}
      <Link href={store.href} className={`${classes.link} ${classes.store}`}>
        {store.label}
      </Link>
    </nav>
  );
}
