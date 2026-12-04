"use client";
// -----------------------------
// Password input with a show/hide button and, for new passwords, the
// rules ticking off as you type. The rules mirror the server's check
// (8 to 72 characters), so a ticked list means the server will accept it.
// -----------------------------
import { useId, useState } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import styles from "./PasswordField.module.css";

interface Props {
  label: string;
  name: string;
  autoComplete: "current-password" | "new-password";
  labels: { show: string; hide: string; ruleLength?: string };
  error?: string;
}

export function PasswordField({ label, name, autoComplete, labels, error }: Props) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState("");
  const rulesId = labels.ruleLength ? `${id}-rules` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const longEnough = value.length >= 8;

  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className={styles.wrap}>
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          className={`input ${styles.input}`}
          autoComplete={autoComplete}
          dir="ltr"
          minLength={autoComplete === "new-password" ? 8 : undefined}
          maxLength={72}
          required
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={[rulesId, errorId].filter(Boolean).join(" ") || undefined}
        />
        <button
          type="button"
          className={`icon-btn ${styles.toggle}`}
          onClick={() => setVisible(!visible)}
          aria-label={visible ? labels.hide : labels.show}
          aria-pressed={visible}
        >
          {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
        </button>
      </div>
      {labels.ruleLength && (
        <p id={rulesId} className={styles.rule} data-met={longEnough || undefined}>
          <Check size={14} aria-hidden />
          {labels.ruleLength}
        </p>
      )}
      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
