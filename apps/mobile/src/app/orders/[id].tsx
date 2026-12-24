import React, { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams } from "expo-router";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { defaultApiClient, queryKeys } from "@repo/api";
import {
  assertValidOrderTransition,
  getNextOrderStatuses,
  type Order,
  type OrderStatus,
} from "@repo/schemas";
import {
  Badge,
  Button,
  EmptyState,
  fontFamilies,
  hapticFeedback,
  KineticStatusFlip,
  Skeleton,
  t,
  tokens,
} from "@repo/ui";
import { CustomerMessagesModal } from "../../features/messages/CustomerMessagesModal";
import {
  formatOrderMoment,
  orderedActions,
  statusTitle,
  transitionLabel,
} from "../../features/orders/orderDetailFormat";
import { customerInitials, formatOrderTotal, orderStatusVariant } from "../../features/orders/orderListFormat";
import { PackingSlipExportModal } from "../../features/orders/PackingSlipExportModal";
import { PaymentSheetModal } from "../../features/payments/PaymentSheetModal";
import { useAppTheme } from "../../features/theme/ThemeContext";

// The summary card is deep emerald in both day and night, like the dashboard's treasury card.
const hero = tokens.colors.dark;

type IconName = keyof typeof Ionicons.glyphMap;

export default function OrderDetailScreen(): React.JSX.Element {
  const params = useLocalSearchParams<{ id?: string; action?: string }>();
  const orderId = params.id ?? "";
  const queryClient = useQueryClient();
  const { isDark, colors } = useAppTheme();
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showMessagesModal, setShowMessagesModal] = useState(false);
  const [showPackingSlipModal, setShowPackingSlipModal] = useState(false);
  const hasAutoAcceptedRef = useRef(false);

  const { data: order, isLoading, isError, error, refetch } = useQuery({
    queryKey: queryKeys.orders.detail(orderId),
    queryFn: () => defaultApiClient.getOrder(orderId),
    enabled: Boolean(orderId),
  });

  const transitionMutation = useMutation<
    Order,
    Error,
    OrderStatus,
    { previousOrder: Order | undefined }
  >({
    mutationFn: async (toStatus: OrderStatus) => {
      if (!order) throw new Error("Order not loaded");
      assertValidOrderTransition(order.status, toStatus);
      return defaultApiClient.transitionOrderStatus({
        orderId,
        fromStatus: order.status,
        toStatus,
        idempotencyKey: `ord_trans_${orderId}_${toStatus}_${Date.now()}`,
      });
    },
    onMutate: async (toStatus: OrderStatus) => {
      // 1. Cancel active queries for detail and list
      await queryClient.cancelQueries({ queryKey: queryKeys.orders.detail(orderId) });
      await queryClient.cancelQueries({ queryKey: queryKeys.orders.lists() });

      // 2. Snapshot previous value
      const previousOrder = queryClient.getQueryData<Order>(queryKeys.orders.detail(orderId));

      // 3. Optimistically patch cache (the server's own timeline entry replaces this one)
      if (previousOrder) {
        const optimisticOrder: Order = {
          ...previousOrder,
          status: toStatus,
          updatedAt: new Date().toISOString(),
          timeline: [
            ...previousOrder.timeline,
            {
              id: `tl_opt_${Date.now()}`,
              status: toStatus,
              timestamp: new Date().toISOString(),
              actor: "You",
            },
          ],
        };
        queryClient.setQueryData(queryKeys.orders.detail(orderId), optimisticOrder);
      }

      return { previousOrder };
    },
    onError: (err, _variables, context) => {
      // 4. Rollback to snapshot on error
      if (context?.previousOrder) {
        queryClient.setQueryData(queryKeys.orders.detail(orderId), context.previousOrder);
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      Alert.alert(
        "Couldn't update the order",
        err.message || "The change was not saved and the order is back to its previous status."
      );
    },
    onSuccess: (updated) => {
      // The status badge flips and the timeline grows, so no extra alert is needed.
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      queryClient.setQueryData(queryKeys.orders.detail(orderId), updated);
    },
    onSettled: () => {
      // 5. Invalidate on settled
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.detail(orderId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.lists() });
    },
  });

  useEffect(() => {
    if (params.action === "accept" && order?.status === "NEW" && !hasAutoAcceptedRef.current && !transitionMutation.isPending) {
      hasAutoAcceptedRef.current = true;
      transitionMutation.mutate("ACCEPTED");
    }
  }, [params.action, order?.status, transitionMutation]);

  const runTransition = (toStatus: OrderStatus) => {
    hapticFeedback.buttonPress();
    if (toStatus !== "CANCELLED") {
      transitionMutation.mutate(toStatus);
      return;
    }
    // Cancelling ends the order for good, so it asks first.
    Alert.alert("Cancel this order?", "A cancelled order can't be reopened.", [
      { text: "Keep order", style: "cancel" },
      { text: t("orders.cancel"), style: "destructive", onPress: () => transitionMutation.mutate("CANCELLED") },
    ]);
  };

  const screen = [styles.container, { backgroundColor: colors.bgCanvas }];

  if (!orderId) {
    return (
      <View style={screen}>
        <EmptyState title="Invalid order link" description="No order ID was provided in the route." />
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={screen}>
        <Skeleton height={190} borderRadius={tokens.radii.sheet + 4} />
        <Skeleton height={50} borderRadius={tokens.radii.full} />
        <Skeleton height={170} borderRadius={tokens.radii.sheet} />
        <Skeleton height={200} borderRadius={tokens.radii.sheet} />
      </View>
    );
  }

  if (isError || !order) {
    return (
      <View style={screen}>
        <EmptyState
          title="Order not found"
          description={error instanceof Error ? error.message : "Could not load order details"}
          actionTitle={t("common.retry")}
          onAction={() => refetch()}
        />
      </View>
    );
  }

  const actions = orderedActions(getNextOrderStatuses(order.status));
  const forward = actions.filter((s) => s !== "CANCELLED");
  const canCancel = actions.includes("CANCELLED");
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const cardStyle = [styles.card, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }];
  const goldEdge = isDark ? "rgba(212, 175, 106, 0.28)" : "rgba(142, 106, 40, 0.22)";

  const quickAction = (label: string, icon: IconName, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        hapticFeedback.selection();
        onPress();
      }}
      style={[styles.quickAction, { borderColor: goldEdge, backgroundColor: colors.bgRaised }]}
    >
      <Ionicons name={icon} size={16} color={colors.gold} />
      <Text style={[styles.quickActionText, { color: colors.textPrimary }]}>{label}</Text>
    </Pressable>
  );

  const contactRow = (icon: IconName, text: string) => (
    <View style={styles.contactRow}>
      <Ionicons name={icon} size={15} color={colors.textSecondary} />
      <Text style={[styles.contactText, { color: colors.textSecondary }]}>{text}</Text>
    </View>
  );

  const moneyRow = (label: string, value: string, strong = false) => (
    <View style={styles.moneyRow}>
      <Text style={[strong ? styles.moneyLabelStrong : styles.moneyLabel, { color: strong ? colors.textPrimary : colors.textSecondary }]}>
        {label}
      </Text>
      <Text style={[strong ? styles.moneyValueStrong : styles.moneyValue, { color: colors.textPrimary }]}>{value}</Text>
    </View>
  );

  return (
    <ScrollView style={{ backgroundColor: colors.bgCanvas }} contentContainerStyle={styles.container}>
      {/* Summary */}
      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={styles.heroIdentity}>
            <Text style={styles.heroLabel}>ORDER</Text>
            <Text style={styles.heroNumber} numberOfLines={1}>
              {order.orderNumber}
            </Text>
            <Text style={styles.heroMeta}>Placed {formatOrderMoment(order.createdAt)}</Text>
          </View>
          <KineticStatusFlip status={order.status}>
            <Badge label={order.status} variant={orderStatusVariant(order.status)} size="sm" />
          </KineticStatusFlip>
        </View>
        <View style={styles.heroDivider} />
        <View style={styles.heroBottom}>
          <View>
            <Text style={styles.heroLabel}>{t("orders.total").toUpperCase()}</Text>
            <Text style={styles.heroTotal}>{formatOrderTotal(order.currency, order.total)}</Text>
          </View>
          <Text style={styles.heroMeta}>
            {itemCount} {itemCount === 1 ? "piece" : "pieces"}
          </Text>
        </View>
      </View>

      {/* Next step */}
      {actions.length > 0 && (
        <View style={styles.actions}>
          {forward.map((status, index) => (
            <Button
              key={status}
              title={transitionLabel(status)}
              variant={index === 0 ? "gold" : "outline"}
              size="lg"
              loading={transitionMutation.isPending && transitionMutation.variables === status}
              disabled={transitionMutation.isPending}
              onPress={() => runTransition(status)}
            />
          ))}
          {canCancel && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("orders.cancel")}
              disabled={transitionMutation.isPending}
              onPress={() => runTransition("CANCELLED")}
              style={styles.cancelLink}
            >
              <Text style={[styles.cancelText, { color: colors.critical }]}>{t("orders.cancel")}</Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Customer */}
      <View style={cardStyle}>
        <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>{t("orders.customer").toUpperCase()}</Text>
        <View style={styles.customerRow}>
          <View style={[styles.monogram, { backgroundColor: colors.goldSubtle }]}>
            <Text style={[styles.monogramText, { color: colors.gold }]}>{customerInitials(order.customer.name)}</Text>
          </View>
          <View style={styles.customerText}>
            <Text style={[styles.customerName, { color: colors.textPrimary }]}>{order.customer.name}</Text>
            {contactRow("call-outline", order.customer.phone)}
            {contactRow("location-outline", order.customer.shippingAddress)}
          </View>
        </View>
        <View style={styles.quickActions}>
          {quickAction("Message", "chatbubble-ellipses-outline", () => setShowMessagesModal(true))}
          {quickAction("Packing slip", "document-text-outline", () => setShowPackingSlipModal(true))}
        </View>
        <Button
          title={`Collect payment \u00B7 ${formatOrderTotal(order.currency, order.total)}`}
          variant="outline"
          onPress={() => setShowPaymentModal(true)}
        />
      </View>

      {/* Items */}
      <View style={cardStyle}>
        <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>
          ITEMS {"\u00B7"} {order.items.length}
        </Text>
        {order.items.map((item, index) => (
          <View
            key={item.id}
            style={[
              styles.itemRow,
              index > 0 ? { borderTopColor: colors.borderSubtle, borderTopWidth: StyleSheet.hairlineWidth } : null,
            ]}
          >
            <View style={styles.itemText}>
              <Text style={[styles.itemTitle, { color: colors.textPrimary }]}>{item.productTitle}</Text>
              <Text style={[styles.itemMeta, { color: colors.textSecondary }]}>
                {item.quantity} {"\u00D7"} {formatOrderTotal(order.currency, item.unitPrice)} {"\u00B7"} SKU {item.sku}
              </Text>
            </View>
            <Text style={[styles.itemPrice, { color: colors.textPrimary }]}>
              {formatOrderTotal(order.currency, item.subtotal)}
            </Text>
          </View>
        ))}
        <View style={[styles.totals, { borderTopColor: colors.borderSubtle }]}>
          {moneyRow("Subtotal", formatOrderTotal(order.currency, order.subtotal))}
          {order.shippingFee > 0 && moneyRow("Delivery", formatOrderTotal(order.currency, order.shippingFee))}
          {order.discountTotal > 0 && moneyRow("Discount", `-${formatOrderTotal(order.currency, order.discountTotal)}`)}
          {moneyRow(t("orders.total"), formatOrderTotal(order.currency, order.total), true)}
        </View>
      </View>

      {/* Timeline */}
      <View style={cardStyle}>
        <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>{t("orders.timeline").toUpperCase()}</Text>
        {order.timeline.map((event, index) => {
          const isLatest = index === order.timeline.length - 1;
          return (
            <View key={event.id} style={styles.timelineRow}>
              <View style={styles.timelineRail}>
                <View
                  style={[
                    styles.timelineDot,
                    { backgroundColor: isLatest ? colors.gold : colors.bgSurface, borderColor: isLatest ? colors.gold : colors.borderStrong },
                  ]}
                />
                {!isLatest && <View style={[styles.timelineLine, { backgroundColor: colors.borderSubtle }]} />}
              </View>
              <View style={styles.timelineText}>
                <Text style={[styles.timelineStatus, { color: isLatest ? colors.gold : colors.textPrimary }]}>
                  {statusTitle(event.status)}
                </Text>
                <Text style={[styles.timelineMeta, { color: colors.textSecondary }]}>
                  {event.actor} {"\u00B7"} {formatOrderMoment(event.timestamp)}
                </Text>
                {event.note ? (
                  <Text style={[styles.timelineNote, { color: colors.textSecondary }]}>{event.note}</Text>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>

      <PaymentSheetModal
        order={order}
        visible={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        onSuccess={() => {
          void queryClient.invalidateQueries({ queryKey: queryKeys.orders.detail(orderId) });
        }}
      />

      <CustomerMessagesModal
        order={order}
        visible={showMessagesModal}
        onClose={() => setShowMessagesModal(false)}
      />

      <PackingSlipExportModal
        order={order}
        visible={showPackingSlipModal}
        onClose={() => setShowPackingSlipModal(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    paddingBottom: 48,
    gap: 16,
  },

  // Summary (always deep emerald)
  heroCard: {
    backgroundColor: hero.bgSurface,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(212, 175, 106, 0.34)",
    padding: 22,
    gap: 16,
  },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  heroIdentity: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  heroLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 10.5,
    letterSpacing: 1.8,
    color: hero.gold,
  },
  heroNumber: {
    fontFamily: fontFamilies.display,
    fontSize: 24,
    letterSpacing: -0.3,
    color: hero.textPrimary,
  },
  heroMeta: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12.5,
    color: hero.textSecondary,
  },
  heroDivider: {
    height: 1,
    backgroundColor: "rgba(212, 175, 106, 0.20)",
  },
  heroBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  heroTotal: {
    fontFamily: fontFamilies.display,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.8,
    color: hero.textPrimary,
    fontVariant: ["tabular-nums"],
    marginTop: 4,
  },

  // Actions
  actions: {
    gap: 10,
  },
  cancelLink: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
  },

  // Cards
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  cardLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 10.5,
    letterSpacing: 1.6,
  },
  customerRow: {
    flexDirection: "row",
    gap: 14,
  },
  monogram: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  monogramText: {
    fontFamily: fontFamilies.displayStrong,
    fontSize: 17,
  },
  customerText: {
    flex: 1,
    gap: 5,
  },
  customerName: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 16,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  contactText: {
    flex: 1,
    fontFamily: fontFamilies.body,
    fontSize: 13,
    lineHeight: 18,
  },
  quickActions: {
    flexDirection: "row",
    gap: 10,
  },
  quickAction: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    borderRadius: tokens.radii.full,
    borderWidth: 1,
  },
  quickActionText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13,
  },

  // Items
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  itemText: {
    flex: 1,
    gap: 3,
  },
  itemTitle: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 14,
  },
  itemMeta: {
    fontFamily: fontFamilies.body,
    fontSize: 12,
  },
  itemPrice: {
    fontFamily: fontFamilies.display,
    fontSize: 16,
    fontVariant: ["tabular-nums"],
  },
  totals: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 6,
  },
  moneyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  moneyLabel: {
    fontFamily: fontFamilies.body,
    fontSize: 13,
  },
  moneyValue: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13,
    fontVariant: ["tabular-nums"],
  },
  moneyLabelStrong: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
  },
  moneyValueStrong: {
    fontFamily: fontFamilies.display,
    fontSize: 20,
    fontVariant: ["tabular-nums"],
  },

  // Timeline
  timelineRow: {
    flexDirection: "row",
    gap: 12,
  },
  timelineRail: {
    width: 14,
    alignItems: "center",
  },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    marginTop: 3,
  },
  timelineLine: {
    flex: 1,
    width: 2,
    marginTop: 2,
    minHeight: 18,
  },
  timelineText: {
    flex: 1,
    gap: 2,
    paddingBottom: 14,
  },
  timelineStatus: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
  },
  timelineMeta: {
    fontFamily: fontFamilies.body,
    fontSize: 12,
  },
  timelineNote: {
    fontFamily: fontFamilies.body,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2,
  },
});
