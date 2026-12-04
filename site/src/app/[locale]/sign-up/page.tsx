// -----------------------------
// SignUp page.
// -----------------------------
import type { Metadata } from "next";
import { SignUpForm } from "@/components/forms/AuthForms";
import { AuthShell } from "@/components/forms/AuthShell";
import { resolveLocale } from "@/lib/i18n/server";

export async function generateMetadata({ params }: PageProps<"/[locale]/sign-up">): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.auth.signUpTitle, robots: { index: false } };
}

export default async function SignUpPage({ params }: PageProps<"/[locale]/sign-up">) {
  const { locale, t } = await resolveLocale(params);
  return (
    <AuthShell title={t.auth.signUpTitle} intro={t.auth.signUpNote} t={t}>
      <SignUpForm locale={locale} t={t} />
    </AuthShell>
  );
}
