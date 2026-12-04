"use client";
// -----------------------------
// Account forms. Each posts to a server action, validates on submit,
// marks failing fields and moves focus to the first one.
// -----------------------------
import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { Field } from "./Field";
import { PasswordField } from "./PasswordField";
import {
  deleteAccount,
  requestPasswordReset,
  resendConfirmation,
  signIn,
  signUp,
  updatePassword,
  updateProfile,
  type FormState,
} from "@/app/actions/auth";
import { LOCALES, LOCALE_NAMES, fill, type Dictionary, type Locale } from "@/lib/i18n";

const IDLE: FormState = { status: "idle" };
type Errors = Dictionary["auth"]["errors"];

/** Focus the first invalid field after a failed submit. */
function useFocusFirstError(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.status === "error") ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);
  return ref;
}

/** Translates a field error key; "required" falls back to the checkout wording. */
function fieldError(key: string | undefined, t: Dictionary): string | undefined {
  if (!key) return undefined;
  if (key === "required") return t.checkout.errors.required;
  return t.auth.errors[key as keyof Errors] ?? t.auth.errors.generic;
}

function Alert({ state, t }: { state: FormState; t: Dictionary }) {
  return (
    <div role="status">
      {state.status === "error" && state.message && (
        <p className="form-alert" data-tone="error">
          {t.auth.errors[state.message as keyof Errors] ?? t.auth.errors.generic}
        </p>
      )}
    </div>
  );
}

// -----------------------------
// Sign in
// -----------------------------
export function SignInForm({
  locale,
  t,
  next,
  linkError,
}: {
  locale: Locale;
  t: Dictionary;
  next?: string;
  linkError?: boolean;
}) {
  const [state, action, pending] = useActionState(signIn, IDLE);
  const ref = useFocusFirstError(state);
  return (
    <form ref={ref} action={action} className="stack" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {next && <input type="hidden" name="next" value={next} />}
      {linkError && state.status === "idle" && (
        <p className="form-alert" data-tone="error">
          {t.auth.errors.linkExpired}
        </p>
      )}
      <Alert state={state} t={t} />
      <Field
        label={t.auth.email}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        dir="ltr"
        required
        error={fieldError(state.fields?.email, t)}
      />
      <PasswordField
        label={t.auth.password}
        name="password"
        autoComplete="current-password"
        labels={{ show: t.auth.showPassword, hide: t.auth.hidePassword }}
        error={fieldError(state.fields?.password, t)}
      />
      <button type="submit" className="btn btn-primary btn-block" disabled={pending}>
        {t.auth.signIn}
      </button>
      <p className="caption">
        <Link href={`/${locale}/forgot-password`}>{t.auth.forgot}</Link>
      </p>
      <p className="caption">
        <Link href={`/${locale}/sign-up${next ? `?next=${encodeURIComponent(next)}` : ""}`}>
          {t.auth.noAccount}
        </Link>
      </p>
    </form>
  );
}

// -----------------------------
// Sign up
// -----------------------------
export function SignUpForm({ locale, t }: { locale: Locale; t: Dictionary }) {
  const [state, action, pending] = useActionState(signUp, IDLE);
  const ref = useFocusFirstError(state);
  const started = useRef<HTMLInputElement>(null);
  // When the form appeared (bot trap: see signUp). Set after mount so server and browser HTML match.
  useEffect(() => {
    if (started.current) started.current.value = String(Date.now());
  }, []);
  if (state.status === "check-email") return <CheckEmail email={state.email ?? ""} locale={locale} t={t} />;
  return (
    <form ref={ref} action={action} className="stack" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input ref={started} type="hidden" name="started" defaultValue="" />
      {/* Hidden from people and screen readers; only bots fill it in. */}
      <div className="visually-hidden" aria-hidden="true">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      <Alert state={state} t={t} />
      <Field
        label={t.auth.name}
        name="name"
        autoComplete="name"
        required
        error={fieldError(state.fields?.name, t)}
      />
      <Field
        label={t.auth.email}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        dir="ltr"
        required
        error={fieldError(state.fields?.email, t)}
      />
      <PasswordField
        label={t.auth.password}
        name="password"
        autoComplete="new-password"
        labels={{ show: t.auth.showPassword, hide: t.auth.hidePassword, ruleLength: t.auth.ruleLength }}
        error={fieldError(state.fields?.password, t)}
      />
      <button type="submit" className="btn btn-primary btn-block" disabled={pending}>
        {t.auth.signUp}
      </button>
      <p className="caption">
        <Link href={`/${locale}/sign-in`}>{t.auth.haveAccount}</Link>
      </p>
    </form>
  );
}

// After sign-up: where the link went, a resend button, and a way back if the address was wrong
function CheckEmail({ email, locale, t }: { email: string; locale: Locale; t: Dictionary }) {
  const [state, action, pending] = useActionState(resendConfirmation, IDLE);
  return (
    <div className="stack">
      <div role="status" className="stack">
        <h2>{t.auth.checkEmailTitle}</h2>
        <p>{fill(t.auth.checkEmailText, { email })}</p>
        {state.status === "success" && (
          <p className="form-alert" data-tone="success">
            {t.auth.resent}
          </p>
        )}
      </div>
      <Alert state={state} t={t} />
      <form action={action}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="email" value={email} />
        <button type="submit" className="btn btn-secondary btn-block" disabled={pending}>
          {t.auth.resend}
        </button>
      </form>
      {/* A full reload starts the form fresh. */}
      <p className="caption">
        <a href={`/${locale}/sign-up`}>{t.auth.wrongEmail}</a>
      </p>
    </div>
  );
}

// -----------------------------
// Forgot password / choose a new one
// -----------------------------
export function ResetRequestForm({ locale, t }: { locale: Locale; t: Dictionary }) {
  const [state, action, pending] = useActionState(requestPasswordReset, IDLE);
  const ref = useFocusFirstError(state);
  return (
    <form ref={ref} action={action} className="stack" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <div role="status">
        {state.status === "success" && (
          <p className="form-alert" data-tone="success">
            {t.auth.linkSent}
          </p>
        )}
      </div>
      <Alert state={state} t={t} />
      <Field
        label={t.auth.email}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        dir="ltr"
        required
        error={fieldError(state.fields?.email, t)}
      />
      <button type="submit" className="btn btn-primary btn-block" disabled={pending}>
        {t.auth.sendLink}
      </button>
    </form>
  );
}

export function NewPasswordForm({ locale, t }: { locale: Locale; t: Dictionary }) {
  const [state, action, pending] = useActionState(updatePassword, IDLE);
  const ref = useFocusFirstError(state);
  return (
    <form ref={ref} action={action} className="stack" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <Alert state={state} t={t} />
      <PasswordField
        label={t.auth.password}
        name="password"
        autoComplete="new-password"
        labels={{ show: t.auth.showPassword, hide: t.auth.hidePassword, ruleLength: t.auth.ruleLength }}
        error={fieldError(state.fields?.password, t)}
      />
      <button type="submit" className="btn btn-primary btn-block" disabled={pending}>
        {t.auth.savePassword}
      </button>
    </form>
  );
}

// -----------------------------
// Profile
// -----------------------------
export function ProfileForm({
  locale,
  t,
  profile,
}: {
  locale: Locale;
  t: Dictionary;
  profile: { full_name: string | null; phone: string | null; locale: string; email: string };
}) {
  const [state, action, pending] = useActionState(updateProfile, IDLE);
  return (
    <form action={action} className="stack">
      <input type="hidden" name="locale" value={locale} />
      <Field label={t.auth.email} name="email" type="email" value={profile.email} readOnly dir="ltr" />
      <Field label={t.auth.name} name="name" autoComplete="name" defaultValue={profile.full_name ?? ""} />
      <Field
        label={t.checkout.phone}
        name="phone"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        dir="ltr"
        defaultValue={profile.phone ?? ""}
      />
      <div className="field">
        <label className="label" htmlFor="preferredLocale">
          {t.account.language}
        </label>
        <select id="preferredLocale" name="preferredLocale" className="select" defaultValue={profile.locale}>
          {LOCALES.map((l) => (
            <option key={l} value={l}>
              {LOCALE_NAMES[l]}
            </option>
          ))}
        </select>
      </div>
      <div role="status">
        {state.status === "success" && (
          <p className="form-alert" data-tone="success">
            {t.account.saved}
          </p>
        )}
      </div>
      <Alert state={state} t={t} />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {t.account.save}
      </button>
    </form>
  );
}

// -----------------------------
// Delete account: type DELETE to confirm
// -----------------------------
export function DeleteAccountForm({ locale, t }: { locale: Locale; t: Dictionary }) {
  const [state, action, pending] = useActionState(deleteAccount, IDLE);
  const ref = useFocusFirstError(state);
  return (
    <form ref={ref} action={action} className="stack">
      <input type="hidden" name="locale" value={locale} />
      <h3>{t.account.deleteConfirmTitle}</h3>
      <p className="muted">{t.account.dangerText}</p>
      <Alert state={state} t={t} />
      <Field
        label={t.account.deleteConfirmLabel}
        name="confirm"
        autoComplete="off"
        dir="ltr"
        error={state.fields?.confirm ? t.account.deleteConfirmLabel : undefined}
      />
      <button type="submit" className="btn btn-danger" disabled={pending}>
        {t.account.deleteButton}
      </button>
    </form>
  );
}
