"use client";
// -----------------------------
// Assistant panel: a button in the corner opens a chat sheet.
// Replies stream in word by word (JSON lines from /api/assistant): first a
// thinking indicator, "searching the collection" while the catalogue is
// searched, then the cards, then the text behind a blinking caret.
// Cards sit in a swipeable row (scroll-snap, with previous/next buttons).
// -----------------------------
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Dialog } from "radix-ui";
import { ChevronLeft, ChevronRight, MessageSquareText, Send, X } from "lucide-react";
import type { Dictionary, Locale } from "@/lib/i18n";
import styles from "./Assistant.module.css";

interface Card {
  id: number;
  href: string;
  name: string;
  image: string | null;
  price: string;
  offer: string | null;
  colors: string[];
  /** The colour that matched the request, when there was one. */
  colour: string | null;
}

interface Message {
  role: "user" | "assistant";
  content: string;
  products?: Card[];
  /** The reply is still arriving. */
  streaming?: boolean;
  /** The catalogue is being searched right now. */
  searching?: boolean;
}

type StreamEvent =
  | { type: "delta"; text: string }
  | { type: "status"; value: string }
  | { type: "products"; products: Card[] }
  | { type: "done" }
  | { type: "error" };

export function Assistant({ locale, t }: { locale: Locale; t: Dictionary["assistant"] }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(0); // bumps to replay the send icon's flight
  const endRef = useRef<HTMLDivElement>(null);

  // Braces matter: scrollIntoView can return a Promise in current browsers, and an
  // effect must return nothing (or a clean-up function), or React crashes.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, busy]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    const next: Message[] = [...messages, { role: "user", content: text }];
    // The reply bubble exists from the start, showing the thinking indicator until words arrive.
    setMessages([...next, { role: "assistant", content: "", streaming: true }]);
    setDraft("");
    setBusy(true);
    setError(null);
    setSent((n) => n + 1);
    const patchReply = (patch: (m: Message) => Message) =>
      setMessages((all) => [...all.slice(0, -1), patch(all.at(-1)!)]);

    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locale,
          // Only the last 12 turns, text only, are sent.
          messages: next.slice(-12).map((m) => ({ role: m.role, content: m.content.slice(0, 600) })),
        }),
      });
      if (response.status === 503) throw new Error("unavailable");
      if (!response.ok || !response.body) throw new Error("failed");

      // Read the reply as it is written: one JSON event per line.
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines.filter((l) => l.trim())) {
          const event = JSON.parse(line) as StreamEvent;
          if (event.type === "error") throw new Error("failed");
          if (event.type === "status") patchReply((m) => ({ ...m, searching: event.value === "searching" }));
          if (event.type === "products") patchReply((m) => ({ ...m, products: event.products }));
          if (event.type === "delta")
            patchReply((m) => ({ ...m, content: m.content + event.text, searching: false }));
        }
      }
      patchReply((m) => ({ ...m, streaming: false, searching: false }));
    } catch (e) {
      setError(e instanceof Error && e.message === "unavailable" ? t.unavailable : t.error);
      // Keep whatever arrived; drop the bubble only if nothing did.
      setMessages((all) => {
        const last = all.at(-1)!;
        return last.content || last.products?.length
          ? [...all.slice(0, -1), { ...last, streaming: false, searching: false }]
          : all.slice(0, -1);
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className={styles.launcher} aria-label={t.open}>
        <MessageSquareText size={20} strokeWidth={1.5} aria-hidden />
        <span className={styles.launcherText}>{t.title}</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content
          className={styles.panel}
          dir={locale === "ar" ? "rtl" : "ltr"}
          aria-describedby={undefined}
        >
          <header className={styles.head}>
            <Dialog.Title className={styles.title}>{t.title}</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label={t.close}>
              <X size={20} strokeWidth={1.5} aria-hidden />
            </Dialog.Close>
          </header>

          <div className={styles.log} role="log" aria-live="polite" aria-busy={busy}>
            <p className={styles.bot}>{t.intro}</p>
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? styles.user : styles.bot}>
                <span className="visually-hidden">{m.role === "user" ? t.you : t.bot}: </span>
                {m.streaming && !m.content && (
                  <p className={styles.thinking}>
                    <span className={styles.dots} aria-hidden>
                      <i />
                      <i />
                      <i />
                    </span>
                    {m.searching && <span className={styles.status}>{t.thinking}</span>}
                  </p>
                )}
                {m.content && (
                  <p>
                    {m.content}
                    {m.streaming && <span className={styles.caret} aria-hidden />}
                  </p>
                )}
                {m.products && m.products.length > 0 && (
                  <Carousel
                    cards={m.products}
                    t={t}
                    rtl={locale === "ar"}
                    onNavigate={() => setOpen(false)}
                  />
                )}
              </div>
            ))}
            {error && (
              <p className="form-alert" data-tone="error">
                {error}
              </p>
            )}
            <div ref={endRef} />
          </div>

          <form className={styles.composer} onSubmit={send}>
            <label htmlFor="assistant-input" className="visually-hidden">
              {t.placeholder}
            </label>
            <input
              id="assistant-input"
              className="input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t.placeholder}
              maxLength={600}
              autoComplete="off"
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy || !draft.trim()}
              aria-label={t.send}
            >
              {/* key changes on every send, replaying the icon's flight */}
              <Send
                key={sent}
                size={18}
                strokeWidth={1.5}
                aria-hidden
                className={`${styles.flip} ${sent ? styles.fly : ""}`}
              />
            </button>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// -----------------------------
// Swipeable product cards
// -----------------------------
function Carousel({
  cards,
  t,
  rtl,
  onNavigate,
}: {
  cards: Card[];
  t: Dictionary["assistant"];
  rtl: boolean;
  onNavigate: () => void;
}) {
  const track = useRef<HTMLUListElement>(null);
  const scroll = (direction: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    // Scrolling "forward" moves left in right-to-left layouts.
    el.scrollBy({ left: direction * (rtl ? -1 : 1) * el.clientWidth * 0.8, behavior: "smooth" });
  };
  const [Prev, Next] = rtl ? [ChevronRight, ChevronLeft] : [ChevronLeft, ChevronRight];

  return (
    <div className={styles.carousel}>
      <ul ref={track} className={styles.track}>
        {cards.map((card, n) => (
          <li key={card.id} className={styles.card} style={{ animationDelay: `${n * 70}ms` }}>
            <div className={styles.cardPhoto}>
              {card.image && <Image src={card.image} alt="" fill sizes="160px" />}
            </div>
            <p className={styles.cardName}>{card.name}</p>
            {card.colour && <p className="caption">{card.colour}</p>}
            <p className={styles.cardSwatches} aria-hidden>
              {/* Two colours can share a swatch, so key by position. */}
              {card.colors.map((hex, i) => (
                <span key={i} style={{ background: hex }} />
              ))}
            </p>
            <p className="price">
              <bdi>{card.price}</bdi>
            </p>
            {card.offer && <p className="caption">{card.offer}</p>}
            <Link href={card.href} className="btn btn-secondary" onClick={onNavigate}>
              {t.view}
            </Link>
          </li>
        ))}
      </ul>
      {cards.length > 1 && (
        <div className={styles.nav}>
          <button type="button" className="icon-btn" onClick={() => scroll(-1)} aria-label={t.prev}>
            <Prev size={18} strokeWidth={1.5} aria-hidden />
          </button>
          <button type="button" className="icon-btn" onClick={() => scroll(1)} aria-label={t.next}>
            <Next size={18} strokeWidth={1.5} aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
