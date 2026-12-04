// -----------------------------
// ResetPassword page.
// -----------------------------
import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/forms/AuthForms";
import { AuthShell } from "@/components/forms/AuthShell";
import { resolveLocale } from "@/lib/i18n/server";

export async function generateMetadata({ params }: PageProps<"/[locale]/reset-password">): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.auth.newPasswordTitle, robots: { index: false } };
}

export default async function ResetPasswordPage({ params }: PageProps<"/[locale]/reset-password">) {
  const { locale, t } = await resolveLocale(params);
  return (
    <AuthShell title={t.auth.newPasswordTitle} t={t}>
      <NewPasswordForm locale={locale} t={t} />
    </AuthShell>
  );
}
