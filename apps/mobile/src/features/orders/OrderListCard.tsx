import React from "react";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { Order } from "@repo/schemas";
import { badgeColors, fontFamilies, hapticFeedback, t, tokens } from "@repo/ui";
import { useAppTheme } from "../theme/ThemeContext";
import {
  customerInitials,
  formatOrderTotal,
  itemsSummary,
  orderStatusIcon,
  orderStatusVariant,
} from "./orderListFormat";

export interface OrderListCardProps {
  order: Order;
}

/** One order in the Orders tab. NEW orders get a gold edge because they need the seller's action. */
export function OrderListCard({ order: item }: OrderListCardProps): React.JSX.Element {
  const { isDark, colors } = useAppTheme();
  const scheme = isDark ? "dark" : "light";

  const status = badgeColors(orderStatusVariant(item.status), scheme);
  const needsAction = item.status === "NEW";
  const createdDate = new Date(item.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <Pressable
      onPress={() => {
        hapticFeedback.selection();
        router.push(`/orders/${item.id}`);
      }}
      accessibilityRole="button"
      accessibilityLabel={`Order ${item.orderNumber}, ${item.customer.name}, ${item.status.toLowerCase()}, ${formatOrderTotal(item.currency, item.total)}`}
      style={({ pressed }) => [
        styles.orderCard,
        {
          backgroundColor: colors.bgSurface,
          borderColor: needsAction ? (isDark ? "rgba(212, 175, 106, 0.45)" : "rgba(142, 106, 40, 0.38)") : colors.borderSubtle,
          opacity: pressed ? 0.9 : 1,
          transform: [{ scale: pressed ? 0.99 : 1.0 }],
        },
      ]}
    >
      <View style={styles.orderTopRow}>
        <View style={[styles.monogram, { backgroundColor: needsAction ? colors.goldSubtle : colors.bgRaised }]}>
          <Text style={[styles.monogramText, { color: needsAction ? colors.gold : colors.textPrimary }]}>
            {customerInitials(item.customer.name)}
          </Text>
        </View>
        <View style={styles.orderIdentity}>
          <Text style={[styles.customerName, { color: colors.textPrimary }]} numberOfLines={1}>
            {item.customer.name}
          </Text>
          <Text style={[styles.orderMeta, { color: colors.textSecondary }]} numberOfLines={1}>
            {item.orderNumber}{" \u00B7 "}{createdDate}
          </Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: status.background }]}>
          <Ionicons name={orderStatusIcon(item.status)} size={11} color={status.text} />
          <Text style={[styles.statusBadgeText, { color: status.text }]}>{item.status}</Text>
        </View>
      </View>

      <View style={[styles.itemBox, { backgroundColor: colors.bgRaised }]}>
        <Text style={[styles.itemLine, { color: colors.textPrimary }]} numberOfLines={1}>
          {itemsSummary(item.items)}
        </Text>
        {item.customer.shippingAddress ? (
          <View style={styles.addressRow}>
            <Ionicons name="location-outline" size={13} color={colors.textSecondary} />
            <Text style={[styles.addressText, { color: colors.textSecondary }]} numberOfLines={1}>
              {item.customer.shippingAddress}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.orderFooter}>
        <View>
          <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>{t("orders.total").toUpperCase()}</Text>
          <Text style={[styles.orderTotal, { color: colors.textPrimary }]}>
            {formatOrderTotal(item.currency, item.total)}
          </Text>
        </View>
        <View style={styles.detailsLink}>
          <Text style={[styles.detailsText, { color: colors.gold }]}>Details</Text>
          <Ionicons name="chevron-forward" size={15} color={colors.gold} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  orderCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
    gap: 12,
  },
  orderTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  monogram: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  monogramText: {
    fontFamily: fontFamilies.displayStrong,
    fontSize: 16,
  },
  orderIdentity: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  customerName: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 15,
  },
  orderMeta: {
    fontFamily: fontFamilies.body,
    fontSize: 12,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: tokens.radii.full,
  },
  statusBadgeText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 10,
    letterSpacing: 0.7,
  },
  itemBox: {
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 4,
  },
  itemLine: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13.5,
  },
  addressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  addressText: {
    fontFamily: fontFamilies.body,
    fontSize: 12,
    flexShrink: 1,
  },
  orderFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  totalLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 10,
    letterSpacing: 1.2,
  },
  orderTotal: {
    fontFamily: fontFamilies.display,
    fontSize: 20,
    fontVariant: ["tabular-nums"],
    marginTop: 2,
  },
  detailsLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    minHeight: 44,
    paddingLeft: 12,
  },
  detailsText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 13,
  },
});
