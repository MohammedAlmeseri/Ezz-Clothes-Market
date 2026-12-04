"use server";
// -----------------------------
// Account actions: sign up, sign in, sign out, password reset, profile
// edits and account deletion. Used with useActionState in the forms.
// -----------------------------
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/env";
import { isLocale, type Locale } from "@/lib/i18n/config";

export type FormState = {
  status: "idle" | "error" | "success" | "check-email";
  /** Key in the dictionary's auth.errors / account section. */
  message?: string;
  fields?: Partial<Record<string, string>>;
  email?: string;
};

// -----------------------------
// Helpers
// -----------------------------
/** Only same-site paths are allowed after sign-in (no open redirects). */
function safeNext(value: FormDataEntryValue | null, locale: Locale): string {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : `/${locale}`;
}

function localeOf(formData: FormData): Locale {
  const value = String(formData.get("locale") ?? "ar");
  return isLocale(value) ? value : "ar";
}

/** Maps Supabase Auth error codes to dictionary keys. */
function authErrorKey(code: string | undefined): string {
  switch (code) {
    case "invalid_credentials":
      return "invalid";
    case "email_not_confirmed":
      return "notConfirmed";
    case "user_already_exists":
    case "email_exists":
      return "emailTaken";
    case "weak_password":
      return "weakPassword";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "rateLimited";
    case "otp_expired":
      return "linkExpired";
    default:
      return "generic";
  }
}

const Email = z.string().trim().toLowerCase().email().max(254);
const Password = z.string().min(8).max(72);

// -----------------------------
// Sign up: sends a confirmation email
// -----------------------------
// Bot trap, two layers:
//   * a hidden "website" field people never see or fill: bots that fill it
//     get the normal "check your email" screen and no account, so they learn nothing;
//   * a minimum fill time: too fast gets a plain "try again" (not a fake
//     success), because a password manager that fills and submits at once
//     is a real person who would otherwise wait for an email that never comes.
const MIN_FILL_MS = 2500;
export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const locale = localeOf(formData);
  const name = String(formData.get("name") ?? "")
    .trim()
    .slice(0, 80);
  const email = Email.safeParse(formData.get("email"));
  const password = Password.safeParse(formData.get("password"));
  const fields: FormState["fields"] = {};
  if (!name) fields.name = "required";
  if (!email.success) fields.email = "email";
  if (!password.success) fields.password = "weakPassword";
  if (Object.keys(fields).length > 0 || !email.success || !password.success)
    return { status: "error", fields };
  if (String(formData.get("website") ?? "") !== "") return { status: "check-email", email: email.data };
  const started = Number(formData.get("started"));
  if (started > 0 && Date.now() - started < MIN_FILL_MS) return { status: "error", message: "tooFast" };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: email.data,
    password: password.data,
    options: {
      data: { full_name: name, locale },
      emailRedirectTo: `${SITE_URL}/auth/confirm?next=/${locale}/account`,
    },
  });
  if (error) return { status: "error", message: authErrorKey(error.code) };
  // Supabase returns a user with no identities when the email is already registered.
  if (data.user && data.user.identities?.length === 0) return { status: "error", message: "emailTaken" };
  if (data.session) redirect(`/${locale}/account`); // email confirmation turned off
  return { status: "check-email", email: email.data };
}

// -----------------------------
// Resend the confirmation email (Supabase rate-limits it per address)
// -----------------------------
export async function resendConfirmation(_prev: FormState, formData: FormData): Promise<FormState> {
  const locale = localeOf(formData);
  const email = Email.safeParse(formData.get("email"));
  if (!email.success) return { status: "error", message: "email" };
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: email.data,
    options: { emailRedirectTo: `${SITE_URL}/auth/confirm?next=/${locale}/account` },
  });
  if (error) return { status: "error", message: authErrorKey(error.code) };
  return { status: "success" };
}

// -----------------------------
// Sign in
// -----------------------------
export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const locale = localeOf(formData);
  const email = Email.safeParse(formData.get("email"));
  const password = String(formData.get("password") ?? "");
  if (!email.success) return { status: "error", fields: { email: "email" } };
  if (!password) return { status: "error", fields: { password: "required" } };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: email.data, password });
  if (error) return { status: "error", message: authErrorKey(error.code) };
  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next"), locale));
}

// -----------------------------
// Sign out
// -----------------------------
export async function signOut(formData: FormData): Promise<void> {
  const locale = localeOf(formData);
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect(`/${locale}`);
}

// -----------------------------
// Password reset: email link, then choose a new password
// -----------------------------
export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const locale = localeOf(formData);
  const email = Email.safeParse(formData.get("email"));
  if (!email.success) return { status: "error", fields: { email: "email" } };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${SITE_URL}/auth/confirm?next=/${locale}/reset-password`,
  });
  // Same answer whether or not the account exists, so emails can't be probed.
  if (error && authErrorKey(error.code) === "rateLimited") return { status: "error", message: "rateLimited" };
  return { status: "success", message: "linkSent" };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const locale = localeOf(formData);
  const password = Password.safeParse(formData.get("password"));
  if (!password.success) return { status: "error", fields: { password: "weakPassword" } };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error) return { status: "error", message: authErrorKey(error.code) };
  redirect(`/${locale}/account?password=saved`);
}

// -----------------------------
// Profile
// -----------------------------
export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { status: "error", message: "generic" };
  const preferred = String(formData.get("preferredLocale") ?? "ar");
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name:
        String(formData.get("name") ?? "")
          .trim()
          .slice(0, 80) || null,
      phone:
        String(formData.get("phone") ?? "")
          .replace(/[^\d+ ]/g, "")
          .slice(0, 20) || null,
      locale: isLocale(preferred) ? preferred : "ar",
    })
    .eq("id", auth.user.id);
  if (error) return { status: "error", message: "generic" };
  revalidatePath("/", "layout");
  return { status: "success", message: "saved" };
}

export async function deleteAddress(formData: FormData): Promise<void> {
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return;
  const supabase = await createClient();
  await supabase.from("addresses").delete().eq("id", id); // RLS: own rows only
  revalidatePath("/", "layout");
}

// -----------------------------
// Delete account: removes the user; profile, cart, favourites, addresses
// and views cascade; orders stay with user_id set to null.
// -----------------------------
export async function deleteAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const locale = localeOf(formData);
  if (String(formData.get("confirm") ?? "").trim() !== "DELETE") {
    return { status: "error", fields: { confirm: "required" } };
  }
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { status: "error", message: "generic" };

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(auth.user.id);
  if (error) return { status: "error", message: "generic" };
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect(`/${locale}?account=deleted`);
}
