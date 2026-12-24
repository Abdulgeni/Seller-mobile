// Pure helpers for the order page, kept out of the route file so they can be tested.
import type { OrderStatus } from "@repo/schemas";
import { t } from "@repo/ui";

type TranslationKey = Parameters<typeof t>[0];

const ACTION_KEY: Partial<Record<OrderStatus, TranslationKey>> = {
  ACCEPTED: "orders.accept",
  PACKED: "orders.pack",
  SHIPPED: "orders.ship",
  DELIVERED: "orders.deliver",
  CANCELLED: "orders.cancel",
};

/** The seller-facing label for moving an order to `status`, e.g. "Mark as Packed". */
export function transitionLabel(status: OrderStatus): string {
  const key = ACTION_KEY[status];
  return key ? t(key) : status;
}

/** Forward steps first, cancelling last, so the main action is always on top. */
export function orderedActions(next: readonly OrderStatus[]): OrderStatus[] {
  return [...next.filter((s) => s !== "CANCELLED"), ...next.filter((s) => s === "CANCELLED")];
}

/** "Oct 27, 10:00 AM" */
export function formatOrderMoment(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/** Title-case a status for the timeline: "SHIPPED" -> "Shipped". */
export function statusTitle(status: OrderStatus): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}
