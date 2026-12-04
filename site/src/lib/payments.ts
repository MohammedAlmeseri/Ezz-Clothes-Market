// -----------------------------
// Payment providers behind one small interface, so the real provider
// (Payoneer once confirmed, otherwise iyzico or PayTR) plugs in without
// touching checkout.
//
// Rules this module keeps:
//   * the amount always comes from the order row the server priced;
//   * card numbers never touch this server (the provider's hosted page
//     or iframe collects them);
//   * marking an order paid goes through mark_order_paid(), which is
//     safe to call twice (idempotent);
//   * the test provider refuses to run in production.
// -----------------------------
import "server-only";
import { serverEnv } from "@/lib/env";

export interface PaymentRequest {
  orderId: string;
  orderNumber: number;
  amount: number;
  currency: "TRY";
  customerEmail: string;
  returnUrl: string;
}

export type PaymentStart =
  /** Paid immediately (test provider). */
  | { kind: "paid"; reference: string }
  /** Send the customer to the provider's hosted payment page. */
  | { kind: "redirect"; url: string; reference: string };

export interface PaymentProvider {
  name: string;
  start(request: PaymentRequest): Promise<PaymentStart>;
}

// -----------------------------
// Test provider: development only, never charges a card
// -----------------------------
const testProvider: PaymentProvider = {
  name: "test",
  async start(request) {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_TEST_PAYMENTS !== "true") {
      throw new Error("The test payment provider is disabled in production.");
    }
    return { kind: "paid", reference: `TEST-${request.orderNumber}-${Date.now()}` };
  },
};

// -----------------------------
// Real provider slot
// shortcut: no live provider is wired yet, because Payoneer's card checkout
// for Turkish lira isn't confirmed; add the adapter here (hosted payment page
// + verified webhook in src/app/api/payments/webhook/route.ts) once it is.
// -----------------------------
const PROVIDERS: Record<string, PaymentProvider> = { test: testProvider };

export function paymentProvider(): PaymentProvider {
  const name = serverEnv().paymentProvider;
  const provider = PROVIDERS[name];
  if (!provider) throw new Error(`Payment provider "${name}" is not set up yet.`);
  return provider;
}

export function isTestPayments(): boolean {
  return serverEnv().paymentProvider === "test";
}
