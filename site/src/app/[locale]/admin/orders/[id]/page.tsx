// -----------------------------
// One order for the owner: contact (WhatsApp, call, email), delivery
// address, pieces, payment, status change, private note and history.
// -----------------------------
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle, Phone, Mail } from "lucide-react";
import { NoteForm, StatusForm } from "@/components/admin/AdminForms";
import { createClient } from "@/lib/supabase/server";
import { fill, formatDateTime, formatPrice, pick } from "@/lib/i18n";
import { resolveLocale } from "@/lib/i18n/server";
import { NEXT_STATUSES, statusTone } from "@/lib/orders";
import type { I18nText, OrderStatus } from "@/lib/types";
import styles from "../../admin.module.css";

export default async function AdminOrder({ params }: PageProps<"/[locale]/admin/orders/[id]">) {
  const { locale, t } = await resolveLocale(params);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, number, status, subtotal, discount, shipping, total, contact, shipping_address, payment_provider, payment_reference, owner_note, created_at, paid_at, order_items(id, product_name, color_name, image, size, quantity, unit_price, line_total), order_events(id, kind, from_status, to_status, note, created_at)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!order) notFound();

  const status = order.status as OrderStatus;
  const contact = order.contact as { name?: string; phone?: string; email?: string };
  const address = order.shipping_address as Record<string, string | null>;
  const phoneDigits = (contact.phone ?? "").replace(/\D/g, "").replace(/^0/, "90");
  const whatsappText = fill(t.orders.number, { number: order.number });
  const events = [...(order.order_events as Record<string, string>[])].sort((a, b) =>
    a.created_at!.localeCompare(b.created_at!),
  );

  const eventText = (e: Record<string, string>) => {
    if (e.kind === "paid") return t.admin.eventPaid;
    if (e.kind === "created") return t.admin.eventCreated;
    if (e.kind === "note") return t.admin.eventNote;
    return fill(t.admin.eventStatus, {
      from: t.orders.status[e.from_status as OrderStatus] ?? e.from_status ?? "",
      to: t.orders.status[e.to_status as OrderStatus] ?? e.to_status ?? "",
    });
  };

  return (
    <>
      <header className={styles.head}>
        <div>
          <p className="caption">
            <Link href={`/${locale}/admin/orders`}>{t.admin.orders}</Link>
          </p>
          <h1>{fill(t.orders.number, { number: order.number })}</h1>
          <p className="caption">{formatDateTime(order.created_at, locale)}</p>
        </div>
        <span className="badge" data-tone={statusTone(status)}>
          {t.orders.status[status]}
        </span>
      </header>

      <div className={styles.detail}>
        <div className="stack">
          {/* Customer: the focal block, one tap to WhatsApp */}
          <section className={styles.panel} aria-labelledby="customer-title">
            <h2 id="customer-title" className={styles.panelTitle}>
              {t.admin.customer}
            </h2>
            <p>
              <strong>{contact.name}</strong>
              <br />
              <bdi dir="ltr">{contact.phone}</bdi>
              {contact.email && (
                <>
                  <br />
                  <bdi dir="ltr">{contact.email}</bdi>
                </>
              )}
            </p>
            <div className={styles.contactActions}>
              {phoneDigits && (
                <a
                  className="btn btn-primary"
                  href={`https://wa.me/${phoneDigits}?text=${encodeURIComponent(whatsappText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle size={18} strokeWidth={1.5} aria-hidden />
                  {fill(t.admin.whatsapp, { name: contact.name ?? "" })}
                </a>
              )}
              {contact.phone && (
                <a className="btn btn-secondary" href={`tel:${contact.phone}`}>
                  <Phone size={18} strokeWidth={1.5} aria-hidden />
                  {t.admin.call}
                </a>
              )}
              {contact.email && (
                <a className="btn btn-secondary" href={`mailto:${contact.email}`}>
                  <Mail size={18} strokeWidth={1.5} aria-hidden />
                  {t.admin.email}
                </a>
              )}
            </div>
          </section>

          <section className={styles.panel} aria-labelledby="address-title">
            <h2 id="address-title" className={styles.panelTitle}>
              {t.admin.address}
            </h2>
            <p>
              {address.full_name}
              <br />
              {address.line1}
              {address.line2 && (
                <>
                  <br />
                  {address.line2}
                </>
              )}
              <br />
              {[address.district, address.city, address.postal_code]
                .filter(Boolean)
                .join(locale === "ar" ? "، " : ", ")}
            </p>
          </section>

          <section className={styles.panel} aria-labelledby="items-title">
            <h2 id="items-title" className={styles.panelTitle}>
              {t.admin.items}
            </h2>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <tbody>
                  {(order.order_items as Record<string, unknown>[]).map((item) => (
                    <tr key={String(item.id)}>
                      <td style={{ width: 56 }}>
                        {item.image ? (
                          <Image src={String(item.image)} alt="" width={44} height={55} className="photo" />
                        ) : null}
                      </td>
                      <td>
                        {pick(item.product_name as I18nText, locale)}
                        <br />
                        <span className="caption">
                          {pick(item.color_name as I18nText, locale)}, {String(item.size)} ×{" "}
                          {String(item.quantity)}
                        </span>
                      </td>
                      <td className="num">
                        <bdi>{formatPrice(Number(item.line_total), locale)}</bdi>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="caption">
              {t.cart.subtotal} <bdi>{formatPrice(Number(order.subtotal), locale)}</bdi>
              {Number(order.discount) > 0 && (
                <>
                  , {t.cart.discount} <bdi dir="ltr">−{formatPrice(Number(order.discount), locale)}</bdi>
                </>
              )}
            </p>
            <p>
              <strong>
                {t.cart.total}: <bdi>{formatPrice(Number(order.total), locale)}</bdi>
              </strong>
            </p>
          </section>
        </div>

        <div className="stack">
          <section className={styles.panel} aria-labelledby="payment-title">
            <h2 id="payment-title" className={styles.panelTitle}>
              {t.admin.payment}
            </h2>
            <p>{order.payment_provider}</p>
            {order.payment_reference && (
              <p className="caption">{fill(t.admin.paymentRef, { ref: order.payment_reference })}</p>
            )}
          </section>
          <section className={styles.panel}>
            <StatusForm orderId={order.id} options={NEXT_STATUSES[status]} t={t} />
          </section>
          <section className={styles.panel}>
            <NoteForm orderId={order.id} note={order.owner_note ?? ""} t={t} />
          </section>
          <section className={styles.panel} aria-labelledby="history-title">
            <h2 id="history-title" className={styles.panelTitle}>
              {t.admin.history}
            </h2>
            <ol className={styles.events}>
              {events.map((e) => (
                <li key={e.id}>
                  <time dateTime={e.created_at}>{formatDateTime(e.created_at!, locale)}</time>
                  {eventText(e)}
                  {e.kind === "note" && e.note && <p className="caption">{e.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}
