// -----------------------------
// Dashboard shell: owner check, then two-step login, then a side menu
// (top tabs on phones). Non-owners see a plain message, never the data.
// The database enforces the same rule: owner data needs a two-step session.
// -----------------------------
import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/AdminNav";
import { TwoStep } from "@/components/admin/TwoStep";
import { ownerAccess } from "@/lib/admin";
import { resolveLocale } from "@/lib/i18n/server";
import styles from "./admin.module.css";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children, params }: LayoutProps<"/[locale]/admin">) {
  const { locale, t } = await resolveLocale(params);
  const access = await ownerAccess();

  if (access === "none") {
    return (
      <div className="container empty">
        <h1>{t.admin.title}</h1>
        <p className="muted">{t.admin.notOwner}</p>
      </div>
    );
  }
  if (access !== "ok") {
    return (
      <TwoStep
        mode={access}
        labels={{
          setupTitle: t.admin.mfaSetupTitle,
          setupText: t.admin.mfaSetupText,
          manual: t.admin.mfaManual,
          challengeTitle: t.admin.mfaChallengeTitle,
          challengeText: t.admin.mfaChallengeText,
          code: t.admin.mfaCode,
          verify: t.admin.mfaVerify,
          wrong: t.admin.mfaWrong,
          failed: t.admin.mfaFailed,
        }}
      />
    );
  }

  const base = `/${locale}/admin`;
  return (
    <div className={`container ${styles.shell}`}>
      <AdminNav
        title={t.admin.title}
        links={[
          { href: base, label: t.admin.overview, exact: true },
          { href: `${base}/orders`, label: t.admin.orders },
          { href: `${base}/products`, label: t.admin.products },
          { href: `${base}/stock`, label: t.admin.stock },
          { href: `${base}/activity`, label: t.admin.activity },
        ]}
        store={{ href: `/${locale}`, label: t.admin.viewStore }}
        classes={{
          nav: styles.side!,
          title: styles.sideTitle!,
          link: styles.sideLink!,
          store: styles.store!,
        }}
      />
      <div className={styles.content}>{children}</div>
    </div>
  );
}
