"use client";
// -----------------------------
// Checkout form: delivery address, contract agreement, pay button.
// Totals are shown from the server; the server prices again on submit.
// -----------------------------
import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { Field } from "@/components/forms/Field";
import { placeOrder, type CheckoutState } from "@/app/actions/checkout";
import { fill, type Dictionary, type Locale } from "@/lib/i18n";
import styles from "./Cart.module.css";

interface Props {
  locale: Locale;
  t: Dictionary;
  totalLabel: string;
  testMode: boolean;
  defaults: {
    fullName: string;
    phone: string;
    city: string;
    district: string;
    line1: string;
    line2: string;
    postalCode: string;
  };
}

const IDLE: CheckoutState = { status: "idle" };

export function CheckoutForm({ locale, t, totalLabel, testMode, defaults }: Props) {
  const [state, action, pending] = useActionState(placeOrder, IDLE);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = t.checkout.errors;
  const err = (key: string) => {
    const code = state.fields?.[key];
    return code ? (errors[code as keyof typeof errors] ?? errors.required) : undefined;
  };

  // Move focus to the first problem after a failed submit.
  useEffect(() => {
    if (state.status === "error")
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], .form-alert')?.focus();
  }, [state]);

  const [before, after] = t.checkout.agree.split("{contract}");
  const [middle, end] = (after ?? "").split("{returns}");

  return (
    <form ref={formRef} action={action} className="stack" noValidate>
      <input type="hidden" name="locale" value={locale} />

      <div role="status">
        {state.status === "error" && state.message && (
          <p className="form-alert" data-tone="error" tabIndex={-1}>
            {fill(errors[state.message as keyof typeof errors] ?? errors.generic, state.messageValues ?? {})}
          </p>
        )}
      </div>

      <fieldset className={styles.panel}>
        <legend className="visually-hidden">{t.checkout.delivery}</legend>
        <h2>{t.checkout.delivery}</h2>
        <div className={styles.formGrid}>
          <Field
            label={t.checkout.fullName}
            name="fullName"
            autoComplete="name"
            defaultValue={defaults.fullName}
            required
            error={err("fullName")}
          />
          <Field
            label={t.checkout.phone}
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            dir="ltr"
            hint={t.checkout.phoneHint}
            defaultValue={defaults.phone}
            required
            error={err("phone")}
          />
          <Field
            label={t.checkout.city}
            name="city"
            autoComplete="address-level1"
            defaultValue={defaults.city}
            required
            error={err("city")}
          />
          <Field
            label={t.checkout.district}
            name="district"
            autoComplete="address-level2"
            defaultValue={defaults.district}
            required
            error={err("district")}
          />
          <div className={styles.wide}>
            <Field
              label={t.checkout.line1}
              name="line1"
              autoComplete="address-line1"
              defaultValue={defaults.line1}
              required
              error={err("line1")}
            />
          </div>
          <Field
            label={t.checkout.line2}
            name="line2"
            autoComplete="address-line2"
            defaultValue={defaults.line2}
          />
          <Field
            label={t.checkout.postalCode}
            name="postalCode"
            autoComplete="postal-code"
            inputMode="numeric"
            dir="ltr"
            defaultValue={defaults.postalCode}
          />
        </div>
        <label className={styles.check}>
          <input type="checkbox" name="saveAddress" defaultChecked />
          {t.checkout.saveAddress}
        </label>
      </fieldset>

      <fieldset className={styles.panel}>
        <legend className="visually-hidden">{t.checkout.payment}</legend>
        <h2>{t.checkout.payment}</h2>
        <p className="muted">{t.checkout.cardOnly}</p>
        {testMode && (
          <p className="form-alert" data-tone="error" role="note">
            {t.checkout.testModeNote}
          </p>
        )}
        <label className={styles.check}>
          <input
            type="checkbox"
            name="agree"
            aria-invalid={state.fields?.agree ? true : undefined}
            aria-describedby={state.fields?.agree ? "agree-error" : undefined}
          />
          <span>
            {before}
            <Link href={`/${locale}/legal/distance-sales`} target="_blank">
              {t.checkout.contractLink}
            </Link>
            {middle}
            <Link href={`/${locale}/legal/returns`} target="_blank">
              {t.checkout.returnsLink}
            </Link>
            {end}
          </span>
        </label>
        {state.fields?.agree && (
          <p id="agree-error" className="field-error">
            {errors.agree}
          </p>
        )}
        <button type="submit" className="btn btn-primary btn-block" disabled={pending}>
          {pending ? t.checkout.paying : fill(t.checkout.payNow, { total: totalLabel })}
        </button>
      </fieldset>
    </form>
  );
}
