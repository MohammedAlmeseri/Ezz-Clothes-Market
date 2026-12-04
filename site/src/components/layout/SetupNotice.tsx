// -----------------------------
// Shown instead of the store until the Supabase keys are in .env.local.
// -----------------------------
import { Logo } from "@/components/brand/Logo";
import type { Dictionary } from "@/lib/i18n";

export function SetupNotice({ t }: { t: Dictionary }) {
  return (
    <div className="container empty setup">
      <Logo className="setup-logo" />
      <h1>{t.errors.setupTitle}</h1>
      <p className="muted">{t.errors.setupText}</p>
    </div>
  );
}
