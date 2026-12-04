// -----------------------------
// Small helpers shared by the customer and owner order views.
// -----------------------------
import type { OrderStatus } from "@/lib/types";

/** Badge colour for each status (always paired with the status text). */
export function statusTone(status: OrderStatus): "success" | "warning" | "error" | "accent" | undefined {
  switch (status) {
    case "pending_payment":
      return "warning";
    case "preparing":
      return "accent";
    // Paid is good news: green, so it can't be mistaken for the red of cancelled in dark mode.
    case "paid":
    case "shipped":
    case "delivered":
      return "success";
    case "cancelled":
    case "refunded":
      return "error";
  }
}

/** Statuses the owner can move an order to from its current one. */
export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["cancelled"],
  paid: ["preparing", "cancelled", "refunded"],
  preparing: ["shipped", "cancelled", "refunded"],
  shipped: ["delivered", "refunded"],
  delivered: ["refunded"],
  cancelled: [],
  refunded: [],
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** "YYYY-MM-DD" days read in Turkish time (UTC+3 all year) as timestamp bounds; anything else is ignored. */
export function dayBounds(from?: string, to?: string): { from?: string; to?: string } {
  return {
    from: from && DAY.test(from) ? `${from}T00:00:00+03:00` : undefined,
    to: to && DAY.test(to) ? `${to}T23:59:59.999+03:00` : undefined,
  };
}
