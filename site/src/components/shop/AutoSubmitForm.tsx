"use client";
// -----------------------------
// The shop's filter form, applied as you choose: chips and dropdowns
// submit straight away, the search box after a short pause in typing.
// It stays a plain GET form (next/form), so results are shareable links
// and it still works with JavaScript off (Enter or the hidden button).
// -----------------------------
import Form from "next/form";
import { useRef, type ComponentProps } from "react";

const TYPING_PAUSE = 450; // ms

export function AutoSubmitForm({ children, ...props }: Omit<ComponentProps<typeof Form>, "onChange">) {
  const timer = useRef<number | undefined>(undefined);
  return (
    <Form
      {...props}
      replace
      scroll={false}
      onChange={(e) => {
        const form = e.currentTarget;
        const typing = e.target instanceof HTMLInputElement && e.target.type === "search";
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => form.requestSubmit(), typing ? TYPING_PAUSE : 0);
      }}
    >
      {children}
    </Form>
  );
}
