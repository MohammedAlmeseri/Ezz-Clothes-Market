// -----------------------------
// POST /api/assistant: one chat turn, streamed.
// The AI work runs in the Python service (site/ai, FastAPI); this route
// validates input, limits the request rate, forwards the turn with the
// shared service token, and passes the service's events on to the browser
// as JSON lines while the model writes:
//   {"type":"status","value":"searching"}   the catalogue is being searched
//   {"type":"products","products":[cards]}  cards for the matching colours
//   {"type":"delta","text":"..."}           the next piece of the reply
//   {"type":"done"} | {"type":"error"}
// Product ids become cards here, translated and priced from the cached catalogue.
// -----------------------------
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getProductsByIds } from "@/lib/catalog";
import { serverEnv } from "@/lib/env";
import { formatPrice, getDictionary, isLocale, pick, type Locale } from "@/lib/i18n";

const Body = z.object({
  locale: z.string(),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(600) }))
    .min(1)
    .max(12),
});

// shortcut: per-instance memory limit (20 turns / 10 min per IP); use a shared store (e.g. Upstash) if abuse shows up on Vercel.
const WINDOW_MS = 10 * 60_000;
const LIMIT = 20;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [key, times] of hits) if (now - times.at(-1)! > WINDOW_MS) hits.delete(key);
  }
  return recent.length > LIMIT;
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(ip)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  // 12 messages of 600 characters fit well under 64 KB; refuse bigger bodies before reading them whole.
  const text = await request.text();
  if (text.length > 64_000) return NextResponse.json({ error: "invalid" }, { status: 413 });
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    /* not JSON: rejected just below */
  }
  const parsed = Body.safeParse(body);
  if (!parsed.success || !isLocale(parsed.data.locale))
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  const locale = parsed.data.locale as Locale;

  // -----------------------------
  // Ask the Python service
  // -----------------------------
  const { aiServiceUrl, aiServiceToken } = serverEnv();
  let upstream: Response;
  try {
    upstream = await fetch(`${aiServiceUrl}/assistant`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${aiServiceToken}` },
      body: JSON.stringify({ locale, messages: parsed.data.messages }),
      signal: AbortSignal.timeout(45_000),
    });
    if (upstream.status === 503) return NextResponse.json({ error: "unavailable" }, { status: 503 });
    if (!upstream.ok || !upstream.body) throw new Error(`AI service answered ${upstream.status}`);
  } catch (error) {
    // Service not running or unreachable: the panel says the assistant isn't connected.
    console.error("assistant failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }

  // -----------------------------
  // Pass the events on; product ids become cards
  // -----------------------------
  const encoder = new TextEncoder();
  const source = upstream.body;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: unknown) => controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      try {
        for await (const line of jsonLines(source)) {
          const event = JSON.parse(line) as {
            type?: string;
            text?: unknown;
            value?: unknown;
            items?: unknown;
          };
          if (event.type === "delta" && typeof event.text === "string")
            send({ type: "delta", text: event.text });
          else if (event.type === "status") send({ type: "status", value: String(event.value) });
          else if (event.type === "products")
            send({ type: "products", products: await cards(event.items, locale) });
          else if (event.type === "done" || event.type === "error") send({ type: event.type });
        }
      } catch (error) {
        console.error("assistant stream failed", error instanceof Error ? error.message : error);
        send({ type: "error" });
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/** Splits a byte stream into complete lines (events can arrive split across chunks). */
async function* jsonLines(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }); // stream: keeps a split UTF-8 character whole
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) if (line.trim()) yield line;
  }
  if (buffer.trim()) yield buffer;
}

/** Cards for the chosen products, showing (and linking to) the colour that matched. */
async function cards(items: unknown, locale: Locale) {
  const list = (Array.isArray(items) ? items : [])
    .filter((i): i is { id: number; skus?: unknown } => Number.isInteger((i as { id?: unknown })?.id))
    .slice(0, 6);
  const products = await getProductsByIds(list.map((i) => i.id));
  const t = getDictionary(locale);
  return products.map((p) => {
    const skus = list.find((i) => i.id === p.id)?.skus;
    const matched = p.variants.filter((v) => Array.isArray(skus) && skus.includes(v.sku));
    const shown = matched[0] ?? p.variants[0]!;
    const others = p.variants.filter((v) => !matched.includes(v));
    return {
      id: p.id,
      href: matched[0]
        ? `/${locale}/product/${p.slug}?color=${encodeURIComponent(shown.sku)}`
        : `/${locale}/product/${p.slug}`,
      name: pick(p.name, locale),
      colour: matched[0] ? pick(shown.color, locale) : null,
      image: shown.images[0] ?? null,
      price: formatPrice(shown.price, locale),
      offer: p.offer ? t.offers[p.offer] : null,
      colors: [...matched, ...others].map((v) => v.colorHex).slice(0, 6),
    };
  });
}
