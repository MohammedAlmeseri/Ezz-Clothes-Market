// -----------------------------
// ForgotPassword page.
// -----------------------------
import type { Metadata } from "next";
import { ResetRequestForm } from "@/components/forms/AuthForms";
import { AuthShell } from "@/components/forms/AuthShell";
import { resolveLocale } from "@/lib/i18n/server";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/forgot-password">): Promise<Metadata> {
  const { t } = await resolveLocale(params);
  return { title: t.auth.resetTitle, robots: { index: false } };
}

export default async function ForgotPasswordPage({ params }: PageProps<"/[locale]/forgot-password">) {
  const { locale, t } = await resolveLocale(params);
  return (
    <AuthShell title={t.auth.resetTitle} intro={t.auth.resetText} t={t}>
      <ResetRequestForm locale={locale} t={t} />
    </AuthShell>
  );
}
