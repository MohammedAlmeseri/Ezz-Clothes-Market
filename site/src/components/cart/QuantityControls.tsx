"use client";
// -----------------------------
// − 2 + and remove, for one line of the order list.
// -----------------------------
import { useTransition } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { setCartQuantity } from "@/app/actions/cart";
import styles from "./Cart.module.css";

interface Props {
  lineId: number;
  quantity: number;
  labels: { decrease: string; increase: string; remove: string; quantity: string };
}

export function QuantityControls({ lineId, quantity, labels }: Props) {
  const [pending, startTransition] = useTransition();
  const set = (next: number) => startTransition(async () => void (await setCartQuantity(lineId, next)));

  return (
    <div className={styles.controls} aria-busy={pending}>
      <div className={styles.stepper} role="group" aria-label={labels.quantity}>
        <button
          type="button"
          className="icon-btn"
          onClick={() => set(quantity - 1)}
          disabled={pending || quantity <= 1}
          aria-label={labels.decrease}
        >
          <Minus size={16} strokeWidth={1.5} aria-hidden />
        </button>
        <output className={styles.qty} aria-live="polite">
          {quantity}
        </output>
        <button
          type="button"
          className="icon-btn"
          onClick={() => set(quantity + 1)}
          disabled={pending || quantity >= 20}
          aria-label={labels.increase}
        >
          <Plus size={16} strokeWidth={1.5} aria-hidden />
        </button>
      </div>
      <button
        type="button"
        className="icon-btn"
        onClick={() => set(0)}
        disabled={pending}
        aria-label={labels.remove}
      >
        <Trash2 size={18} strokeWidth={1.5} aria-hidden />
      </button>
    </div>
  );
}
