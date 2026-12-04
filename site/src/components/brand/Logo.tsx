// -----------------------------
// The C2 Naskh logo as inline vector paths (no font needed).
// Ink follows the text colour; the rule and diamond use the brass token.
// -----------------------------
import { LOGO } from "./logo-paths";

interface LogoProps {
  /** "full": عز over the rule with IZZ; "mark": عز alone. */
  variant?: "full" | "mark";
  className?: string;
  title?: string;
}

export function Logo({ variant = "full", className, title = "IZZ عز" }: LogoProps) {
  if (variant === "mark") {
    return (
      <svg viewBox={LOGO.mark.viewBox} className={className} role="img" aria-label={title}>
        <path transform={LOGO.mark.arabic} d={LOGO.arabic} fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox={LOGO.primary.viewBox} className={className} role="img" aria-label={title}>
      <path transform={LOGO.primary.arabic} d={LOGO.arabic} fill="currentColor" />
      <path d={LOGO.primary.rule.line} stroke="var(--rule)" strokeWidth={LOGO.strokeWidth} fill="none" />
      <path d={LOGO.primary.rule.diamond} fill="var(--rule)" />
      <path transform={LOGO.primary.latin} d={LOGO.latin} fill="currentColor" />
    </svg>
  );
}
