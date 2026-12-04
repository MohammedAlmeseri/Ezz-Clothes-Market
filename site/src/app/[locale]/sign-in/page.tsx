// -----------------------------
// SignIn page.
// -----------------------------
import type { Metadata } from "next";
import { SignInForm } from "@/components/forms/AuthForms";
import { AuthShell } from "@/components/forms/AuthShell";
import { resolveLocale } from "@/lib/i18n/server";

export async function generateMetadata({ params }: PageProps<"/[locale]/sign-in">): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.auth.signInTitle, robots: { index: false } };
}

export default async function SignInPage({ params, searchParams }: PageProps<"/[locale]/sign-in">) {
  const { locale, t } = await resolveLocale(params);
  const query = await searchParams;
  const next = typeof query.next === "string" ? query.next : undefined;
  return (
    <AuthShell title={t.auth.signInTitle} t={t}>
      <SignInForm locale={locale} t={t} next={next} linkError={query.error === "linkExpired"} />
    </AuthShell>
  );
}
