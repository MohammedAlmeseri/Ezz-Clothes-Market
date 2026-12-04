// -----------------------------
// Layout for the account pages (sign in, sign up, password reset):
// the form on one side, and on the other the brand's hang tag with the
// three reasons to have an account. On phones the tag drops below the form.
// -----------------------------
import { Heart, PackageCheck, ShoppingBag } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import type { Dictionary } from "@/lib/i18n";
import styles from "./AuthShell.module.css";

interface Props {
  title: string;
  intro?: string;
  t: Dictionary;
  children: React.ReactNode;
}

export function AuthShell({ title, intro, t, children }: Props) {
  const benefits = [
    { Icon: Heart, text: t.auth.benefitFavourites },
    { Icon: ShoppingBag, text: t.auth.benefitList },
    { Icon: PackageCheck, text: t.auth.benefitOrders },
  ];
  return (
    <div className={`container ${styles.shell}`}>
      <div className={styles.formSide}>
        <h1 className={styles.title}>{title}</h1>
        {intro && <p className="muted">{intro}</p>}
        {children}
      </div>

      <aside className={styles.tag} aria-labelledby="benefits-title">
        <span className={styles.hole} aria-hidden="true" />
        <Logo className={styles.logo} title="" />
        <h2 id="benefits-title" className={styles.tagTitle}>
          {t.auth.benefitsTitle}
        </h2>
        <ul className={styles.benefits}>
          {benefits.map(({ Icon, text }) => (
            <li key={text}>
              <Icon size={20} strokeWidth={1.5} aria-hidden />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
