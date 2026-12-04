// -----------------------------
// Account: profile, saved addresses, sign out, delete account.
// -----------------------------
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DeleteAccountForm, ProfileForm } from "@/components/forms/AuthForms";
import { deleteAddress, signOut } from "@/app/actions/auth";
import { createClient, getProfile } from "@/lib/supabase/server";
import { resolveLocale } from "@/lib/i18n/server";
import styles from "./account.module.css";

export async function generateMetadata({ params }: PageProps<"/[locale]/account">): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.account.title, robots: { index: false } };
}

export default async function AccountPage({ params, searchParams }: PageProps<"/[locale]/account">) {
  const { locale, t } = await resolveLocale(params);
  const profile = await getProfile();
  if (!profile) redirect(`/${locale}/sign-in?next=/${locale}/account`);
  const passwordSaved = (await searchParams).password === "saved";

  const supabase = await createClient();
  const { data: addresses } = await supabase
    .from("addresses")
    .select("id, full_name, phone, city, district, line1, line2")
    .order("created_at", { ascending: false });

  return (
    <div className={`container ${styles.page}`}>
      <header className={`page-head ${styles.head}`}>
        <h1>{t.account.title}</h1>
        <nav className={styles.links}>
          <Link href={`/${locale}/orders`}>{t.nav.orders}</Link>
          <Link href={`/${locale}/favourites`}>{t.nav.favourites}</Link>
          {profile.role === "owner" && <Link href={`/${locale}/admin`}>{t.nav.dashboard}</Link>}
        </nav>
      </header>

      {passwordSaved && (
        <p className="form-alert" data-tone="success" role="status">
          {t.auth.passwordSaved}
        </p>
      )}

      <section className="card panel stack" aria-labelledby="profile-title">
        <h2 id="profile-title">{t.account.profile}</h2>
        <ProfileForm locale={locale} t={t} profile={profile} />
      </section>

      <section className="card panel stack" aria-labelledby="addresses-title">
        <h2 id="addresses-title">{t.account.addresses}</h2>
        {addresses && addresses.length > 0 ? (
          <ul className={styles.addresses}>
            {addresses.map((a) => (
              <li key={a.id} className={styles.address}>
                <div>
                  <p>
                    <strong>{a.full_name}</strong>
                  </p>
                  <p className="caption">
                    <bdi dir="ltr">{a.phone}</bdi>
                  </p>
                  <p>
                    {[a.line1, a.line2, a.district, a.city]
                      .filter(Boolean)
                      .join(locale === "ar" ? "، " : ", ")}
                  </p>
                </div>
                <form action={deleteAddress}>
                  <input type="hidden" name="id" value={a.id} />
                  <button type="submit" className="btn btn-ghost">
                    {t.account.removeAddress}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">{t.account.noAddresses}</p>
        )}
      </section>

      <form action={signOut}>
        <input type="hidden" name="locale" value={locale} />
        <button type="submit" className="btn btn-secondary">
          {t.auth.signOut}
        </button>
      </form>

      <section className={`card panel ${styles.danger}`} aria-labelledby="danger-title">
        <h2 id="danger-title">{t.account.dangerTitle}</h2>
        <details>
          <summary className="btn btn-ghost">{t.account.deleteButton}</summary>
          <DeleteAccountForm locale={locale} t={t} />
        </details>
      </section>
    </div>
  );
}
