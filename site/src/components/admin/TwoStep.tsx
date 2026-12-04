"use client";
// -----------------------------
// Two-step login for the dashboard (Supabase MFA, authenticator app).
//   * enroll:    first visit: show a QR code and its key, confirm one code
//   * challenge: later visits: ask for the current 6-digit code
// A correct code upgrades the session to "aal2"; the database only gives
// owner data to such sessions (see supabase/migrations/003_owner_two_step.sql).
// -----------------------------
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import styles from "./TwoStep.module.css";

interface Labels {
  setupTitle: string;
  setupText: string;
  manual: string;
  challengeTitle: string;
  challengeText: string;
  code: string;
  verify: string;
  wrong: string;
  failed: string;
}

export function TwoStep({ mode, labels }: { mode: "enroll" | "challenge"; labels: Labels }) {
  const router = useRouter();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qr, setQr] = useState<{ image: string; secret: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const started = useRef(false);

  // -----------------------------
  // Find (challenge) or create (enroll) the authenticator factor
  // -----------------------------
  useEffect(() => {
    if (started.current) return; // React runs effects twice in development
    started.current = true;
    const supabase = createClient();
    (async () => {
      const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) return setError(labels.failed);
      if (mode === "challenge") {
        const verified = factors.totp.find((f) => f.status === "verified");
        return verified ? setFactorId(verified.id) : setError(labels.failed);
      }
      // A setup abandoned earlier leaves an unverified factor behind; clear it first.
      for (const stale of factors.all.filter((f) => f.status === "unverified")) {
        await supabase.auth.mfa.unenroll({ factorId: stale.id });
      }
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "IZZ dashboard",
      });
      if (enrollError) return setError(labels.failed);
      setFactorId(data.id);
      setQr({ image: data.totp.qr_code, secret: data.totp.secret });
    })();
  }, [mode, labels.failed]);

  async function verify(formData: FormData) {
    const code = String(formData.get("code") ?? "").replace(/\D/g, "");
    if (!factorId || code.length !== 6) return setError(labels.wrong);
    setPending(true);
    const { error: verifyError } = await createClient().auth.mfa.challengeAndVerify({ factorId, code });
    setPending(false);
    if (verifyError) return setError(labels.wrong);
    router.refresh(); // the session is now aal2: load the dashboard
  }

  return (
    <div className={`container ${styles.wrap}`}>
      <form action={verify} className={styles.card}>
        <ShieldCheck size={32} strokeWidth={1.5} className={styles.icon} aria-hidden />
        <h1 className={styles.title}>{mode === "enroll" ? labels.setupTitle : labels.challengeTitle}</h1>
        <p className="muted">{mode === "enroll" ? labels.setupText : labels.challengeText}</p>

        {mode === "enroll" && qr && (
          <>
            {/* The QR code is an SVG data URL from Supabase; next/image adds nothing here. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr.image} alt="" width={180} height={180} className={styles.qr} />
            <p className="caption">{labels.manual}</p>
            <code className={styles.secret} dir="ltr">
              {qr.secret}
            </code>
          </>
        )}

        <div className="field">
          <label className="label" htmlFor="code">
            {labels.code}
          </label>
          <input
            id="code"
            name="code"
            className={`input ${styles.code}`}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            dir="ltr"
            required
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "code-error" : undefined}
          />
        </div>
        <div role="status">
          {error && (
            <p id="code-error" className="form-alert" data-tone="error">
              {error}
            </p>
          )}
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={pending || !factorId}>
          {labels.verify}
        </button>
      </form>
    </div>
  );
}
