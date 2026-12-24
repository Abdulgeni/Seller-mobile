// Pure helpers for the order list, kept out of the route file so they can be tested.
import type { Ionicons } from "@expo/vector-icons";
import type { OrderStatus } from "@repo/schemas";
import type { BadgeVariant } from "@repo/ui";

type IconName = keyof typeof Ionicons.glyphMap;

// Order status -> shared Badge palette, so the list and the order page use one set of colours.
const STATUS_VARIANT: Record<OrderStatus, BadgeVariant> = {
  NEW: "new",
  ACCEPTED: "accepted",
  PACKED: "packed",
  SHIPPED: "shipped",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
};

const STATUS_ICON: Record<OrderStatus, IconName> = {
  NEW: "sparkles",
  ACCEPTED: "checkmark-circle",
  PACKED: "cube",
  SHIPPED: "airplane",
  DELIVERED: "ribbon",
  CANCELLED: "close-circle",
};

export function orderStatusVariant(status: OrderStatus): BadgeVariant {
  return STATUS_VARIANT[status];
}

export function orderStatusIcon(status: OrderStatus): IconName {
  return STATUS_ICON[status];
}

/** "Dawit Alemu" -> "DA"; one name -> its first two letters; empty -> "?" */
export function customerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0] ?? "").slice(0, 2).toUpperCase();
  return ((parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")).toUpperCase();
}

/** "Menen Habesha Kemis \u00D7 2", plus " \u00B7 +1 more" when the order has more lines. */
export function itemsSummary(items: { productTitle: string; quantity: number }[]): string {
  const first = items[0];
  if (!first) return "No items";
  const extra = items.length - 1;
  return `${first.productTitle} \u00D7 ${first.quantity}${extra > 0 ? ` \u00B7 +${extra} more` : ""}`;
}

/** "ETB 49,350", or "ETB 49,350.5" when there are cents. */
export function formatOrderTotal(currency: string, total: number): string {
  return `${currency} ${total.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}
