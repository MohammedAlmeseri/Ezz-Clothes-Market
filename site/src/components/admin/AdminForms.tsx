"use client";
// -----------------------------
// Owner forms: order status, private note, product editing, photo upload,
// adding a product or a colour, and the stock table.
// -----------------------------
import { useActionState, useState, useTransition } from "react";
import {
  addColour,
  createProduct,
  saveOrderNote,
  saveProduct,
  saveStock,
  updateOrderStatus,
  addVariantImage,
  type AdminState,
} from "@/app/actions/admin";
import { Field } from "@/components/forms/Field";
import { createClient } from "@/lib/supabase/client";
import { LOCALES, LOCALE_NAMES, fill, type Dictionary, type Locale } from "@/lib/i18n";
import { CATEGORIES, SIZES, type OrderStatus } from "@/lib/types";

const IDLE: AdminState = { status: "idle" };

function Result({ state, ok, failed }: { state: AdminState; ok: string; failed: string }) {
  return (
    <div role="status">
      {state.status !== "idle" && (
        <p className="form-alert" data-tone={state.status === "success" ? "success" : "error"}>
          {state.status === "success" ? ok : failed}
        </p>
      )}
    </div>
  );
}

// -----------------------------
// Order status
// -----------------------------
export function StatusForm({
  orderId,
  options,
  t,
}: {
  orderId: string;
  options: OrderStatus[];
  t: Dictionary;
}) {
  const [state, action, pending] = useActionState(updateOrderStatus, IDLE);
  if (options.length === 0) return null;
  return (
    <form action={action} className="stack">
      <input type="hidden" name="orderId" value={orderId} />
      <div className="field">
        <label className="label" htmlFor="status">
          {t.admin.changeStatus}
        </label>
        <select id="status" name="status" className="select" defaultValue={options[0]}>
          {options.map((s) => (
            <option key={s} value={s}>
              {t.orders.status[s]}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {t.admin.updateStatus}
      </button>
      <Result state={state} ok={t.admin.statusUpdated} failed={t.errors.genericText} />
    </form>
  );
}

// -----------------------------
// Private note
// -----------------------------
export function NoteForm({ orderId, note, t }: { orderId: string; note: string; t: Dictionary }) {
  const [state, action, pending] = useActionState(saveOrderNote, IDLE);
  return (
    <form action={action} className="stack">
      <input type="hidden" name="orderId" value={orderId} />
      <div className="field">
        <label className="label" htmlFor="note">
          {t.admin.note}
        </label>
        <textarea id="note" name="note" className="textarea" defaultValue={note} maxLength={2000} />
      </div>
      <button type="submit" className="btn btn-secondary" disabled={pending}>
        {t.admin.saveNote}
      </button>
      <Result state={state} ok={t.account.saved} failed={t.errors.genericText} />
    </form>
  );
}

// -----------------------------
// Product editing (the variant fields are rendered by the server page)
// -----------------------------
export function ProductForm({
  children,
  t,
  barClass,
}: {
  children: React.ReactNode;
  t: Dictionary;
  /** Pins the result and the save button to the bottom of the screen on long forms. */
  barClass?: string;
}) {
  const [state, action, pending] = useActionState(saveProduct, IDLE);
  return (
    <form action={action} className="stack">
      {children}
      <div className={barClass}>
        <Result state={state} ok={t.admin.productSaved} failed={t.errors.genericText} />
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {t.admin.saveProduct}
        </button>
      </div>
    </form>
  );
}

// -----------------------------
// Photo upload: straight to Supabase Storage (owner-only bucket policy),
// then the server records the public address on the colour.
// -----------------------------
export function PhotoUpload({ variantId, label }: { variantId: number; label: string }) {
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function upload(file: File) {
    setFailed(false);
    // Same limits as the storage bucket: WebP, JPEG or PNG, 5 MB at most.
    if (!["image/webp", "image/jpeg", "image/png"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setFailed(true);
      return;
    }
    startTransition(async () => {
      const supabase = createClient();
      const path = `${variantId}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const { error } = await supabase.storage
        .from("product-images")
        .upload(path, file, { contentType: file.type });
      if (error) return setFailed(true);
      const { data } = supabase.storage.from("product-images").getPublicUrl(path);
      const result = await addVariantImage(variantId, data.publicUrl);
      if (!result) setFailed(true);
    });
  }

  return (
    <label className="btn btn-ghost" aria-busy={pending}>
      {label}
      <input
        type="file"
        accept="image/webp,image/jpeg,image/png"
        className="visually-hidden"
        onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
      />
      {failed && <span className="field-error"> ×</span>}
    </label>
  );
}

// -----------------------------
// Colour fields (names in three languages, swatch, prices, stock per size)
// -----------------------------
function ColourFields({ t }: { t: Dictionary }) {
  const names = { ar: "colourAr", en: "colourEn", tr: "colourTr" } as const;
  return (
    <>
      <div className="stack">
        {LOCALES.map((l) => (
          <Field
            key={l}
            label={fill(t.admin.colourNameIn, { lang: LOCALE_NAMES[l] })}
            name={names[l]}
            dir={l === "ar" ? "rtl" : "ltr"}
            required={l !== "tr"}
          />
        ))}
      </div>
      <div className="field">
        <label className="label" htmlFor="hex">
          {t.admin.colourHex}
        </label>
        <input id="hex" name="hex" type="color" className="input" defaultValue="#1f2a44" />
      </div>
      <Field label={t.admin.price} name="price" type="number" min={0} step="1" inputMode="numeric" required />
      <Field label={t.admin.compareAt} name="compareAt" type="number" min={0} step="1" inputMode="numeric" />
      <fieldset className="stack">
        <legend className="label">{t.admin.stock}</legend>
        <p className="hint">{t.admin.stockHint}</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "8px" }}>
          {SIZES.map((size) => (
            <Field
              key={size}
              label={size}
              name={`stock-${size}`}
              type="number"
              min={0}
              step="1"
              inputMode="numeric"
            />
          ))}
        </div>
      </fieldset>
    </>
  );
}

// -----------------------------
// Add a product (opens its edit page for photos once created)
// -----------------------------
export function NewProductForm({ locale, t }: { locale: Locale; t: Dictionary }) {
  const [state, action, pending] = useActionState(createProduct, IDLE);
  const text = { ar: "Ar", en: "En", tr: "Tr" } as const;
  return (
    <form action={action} className="stack">
      <input type="hidden" name="locale" value={locale} />
      <Field
        label={t.admin.slug}
        name="slug"
        hint={t.admin.slugHint}
        dir="ltr"
        pattern="[a-z0-9]+(-[a-z0-9]+)*"
        required
      />
      <div className="field">
        <label className="label" htmlFor="category">
          {t.admin.category}
        </label>
        <select id="category" name="category" className="select" defaultValue="hoodie">
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {t.categories[c]}
            </option>
          ))}
        </select>
      </div>
      {LOCALES.map((l) => (
        <div key={l} className="stack">
          <Field
            label={fill(t.admin.nameIn, { lang: LOCALE_NAMES[l] })}
            name={`name${text[l]}`}
            dir={l === "ar" ? "rtl" : "ltr"}
            required={l !== "tr"}
          />
          <Field
            label={fill(t.admin.descriptionIn, { lang: LOCALE_NAMES[l] })}
            name={`description${text[l]}`}
            dir={l === "ar" ? "rtl" : "ltr"}
          />
        </div>
      ))}
      <div className="field">
        <label className="label" htmlFor="offer">
          {t.admin.offer}
        </label>
        <select id="offer" name="offer" className="select" defaultValue="">
          <option value="">{t.admin.noOffer}</option>
          <option value="three_for_1000">{t.offers.three_for_1000}</option>
          <option value="four_for_1000">{t.offers.four_for_1000}</option>
        </select>
      </div>
      <div className="field">
        <label className="label" htmlFor="productStatus">
          {t.admin.productStatus}
        </label>
        <select id="productStatus" name="productStatus" className="select" defaultValue="hidden">
          <option value="active">{t.admin.statusActive}</option>
          <option value="coming_soon">{t.admin.statusComingSoon}</option>
          <option value="hidden">{t.admin.statusHidden}</option>
        </select>
      </div>
      <fieldset className="stack">
        <legend className="label">{t.admin.firstColour}</legend>
        <ColourFields t={t} />
      </fieldset>
      <p className="caption">{t.admin.photosAfter}</p>
      <Result
        state={state}
        ok={t.admin.productSaved}
        failed={state.message === "slugTaken" ? t.admin.slugTaken : t.errors.genericText}
      />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {t.admin.createProduct}
      </button>
    </form>
  );
}

// -----------------------------
// Add a colour to the product being edited
// -----------------------------
export function AddColourForm({ productId, t }: { productId: number; t: Dictionary }) {
  const [state, action, pending] = useActionState(addColour, IDLE);
  return (
    <details>
      <summary className="btn btn-secondary">{t.admin.addColour}</summary>
      <form action={action} className="stack" style={{ marginBlockStart: "16px" }}>
        <input type="hidden" name="productId" value={productId} />
        <ColourFields t={t} />
        <Result state={state} ok={t.admin.colourAdded} failed={t.errors.genericText} />
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {t.admin.addColour}
        </button>
      </form>
    </details>
  );
}

// -----------------------------
// Stock table (the rows are rendered by the server page)
// -----------------------------
export function StockForm({
  children,
  t,
  barClass,
}: {
  children: React.ReactNode;
  t: Dictionary;
  barClass?: string;
}) {
  const [state, action, pending] = useActionState(saveStock, IDLE);
  return (
    <form action={action} className="stack">
      {children}
      <div className={barClass}>
        <Result state={state} ok={t.admin.stockSaved} failed={t.errors.genericText} />
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {t.admin.saveStock}
        </button>
      </div>
    </form>
  );
}
