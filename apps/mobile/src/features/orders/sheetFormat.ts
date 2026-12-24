// Text and rules for the order sheets (payment, messages, packing slip), kept out of the
// components so they can be tested.
import type { Order, PaymentFailureReason, PaymentProvider, PaymentTransaction } from "@repo/schemas";

export const PROVIDERS: readonly { id: PaymentProvider; label: string }[] = [
  { id: "TELEBIRR", label: "Telebirr" },
  { id: "CBE", label: "CBE Birr" },
  { id: "MPESA", label: "M-Pesa" },
];

export function providerLabel(provider: PaymentProvider | undefined): string {
  return PROVIDERS.find((p) => p.id === provider)?.label ?? "Telebirr";
}

/**
 * Turns what the seller typed into an international number. Local Ethiopian forms
 * (09…, 07…, 9…, 7…) get +251; anything else must already start with +.
 * Returns null when it cannot be a phone number.
 */
export function normalisePhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s()-]/g, "");
  let phone = cleaned;
  if (/^0[79]\d{8}$/.test(cleaned)) phone = `+251${cleaned.slice(1)}`;
  else if (/^[79]\d{8}$/.test(cleaned)) phone = `+251${cleaned}`;
  else if (/^251[79]\d{8}$/.test(cleaned)) phone = `+${cleaned}`;
  return /^\+\d{10,15}$/.test(phone) ? phone : null;
}

const FAILURE_TEXT: Record<PaymentFailureReason, string> = {
  INSUFFICIENT_FUNDS: "The customer's balance was too low.",
  USER_CANCELLED: "The customer declined the request.",
  TIMEOUT: "The customer didn't answer in time.",
  INVALID_PIN: "The customer entered a wrong PIN.",
  PROVIDER_ERROR: "The payment provider had a problem. Try again in a moment.",
  NETWORK_ERROR: "The connection dropped. Check your signal and try again.",
};

/** A plain sentence for a payment that did not go through. */
export function failureText(tx: Pick<PaymentTransaction, "state" | "failureReason"> | null, fallback?: string): string {
  if (tx?.failureReason) return FAILURE_TEXT[tx.failureReason];
  if (tx?.state === "CANCELLED") return FAILURE_TEXT.USER_CANCELLED;
  if (tx?.state === "TIMEOUT") return FAILURE_TEXT.TIMEOUT;
  return fallback ?? "The payment didn't go through.";
}

export interface QuickReply {
  id: string;
  title: string;
  template: string;
}

/** Short replies the seller can edit before sending. Nothing in them promises a time or a payment. */
export const QUICK_REPLIES: readonly QuickReply[] = [
  { id: "hello", title: "Hello", template: "Hello {name}, thank you for your order {order}." },
  { id: "packed", title: "Packed", template: "Hello {name}, your order {order} is packed and ready to go out." },
  { id: "on_way", title: "On its way", template: "Hello {name}, your order {order} is on its way." },
  { id: "paid", title: "Payment received", template: "Hello {name}, we have received your payment for order {order}. Thank you!" },
  { id: "question", title: "A question", template: "Hello {name}, a quick question about your order {order}: " },
];

export function fillReply(template: string, order: Pick<Order, "orderNumber" | "customer">): string {
  const first = order.customer.name.trim().split(/\s+/)[0] ?? "";
  return template.replace(/\{name\}/g, first).replace(/\{order\}/g, order.orderNumber);
}

export function unitCount(order: Pick<Order, "items">): number {
  return order.items.reduce((sum, item) => sum + item.quantity, 0);
}

/** The packing slip as plain text, for sharing or printing from another app. */
export function packingSlipText(order: Order): string {
  const lines = order.items.map(
    (item, i) => `[ ] ${i + 1}. ${item.productTitle}  x${item.quantity}  (SKU ${item.sku})`,
  );
  return [
    "HALAL MARKET - PACKING SLIP",
    "",
    `Order:    ${order.orderNumber}`,
    `Date:     ${new Date(order.createdAt).toLocaleDateString()}`,
    "",
    "SHIP TO",
    order.customer.name,
    order.customer.phone,
    order.customer.shippingAddress,
    "",
    `ITEMS (${unitCount(order)} ${unitCount(order) === 1 ? "piece" : "pieces"})`,
    ...lines,
    "",
    "Packed by: ______________________",
  ].join("\n");
}
