import React, { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { createSyncExecutor, defaultApiClient, queryKeys, syncQueue } from "@repo/api";
import { type Order, type Product } from "@repo/schemas";
import { fontFamilies, hapticFeedback, tokens } from "@repo/ui";
import { formatOrderTotal, orderStatusIcon } from "../orders/orderListFormat";
import { formatPrice } from "../products/catalogueFormat";
import { statusTitle } from "../orders/orderDetailFormat";
import { useSettingsStore } from "../settings/settingsStore";
import { useAppTheme } from "../theme/ThemeContext";
import { type CommandAction, resultCount, searchCommands } from "./commandResults";
import { useCommandPaletteStore } from "./commandStore";

type IconName = keyof typeof Ionicons.glyphMap;

interface PaletteAction extends CommandAction {
  icon: IconName;
  run: () => void | Promise<void>;
}

export function CommandPaletteModal(): React.JSX.Element | null {
  const { isOpen, close } = useCommandPaletteStore();
  const { isDark, colors } = useAppTheme();
  const [query, setQuery] = useState("");
  const queryClient = useQueryClient();

  // Only what the app has already loaded can be searched here.
  const cachedProducts = queryClient.getQueryData<Product[]>(queryKeys.products.list()) ?? [];
  const cachedOrders = queryClient.getQueryData<Order[]>(queryKeys.orders.list()) ?? [];

  const actions: PaletteAction[] = useMemo(
    () => [
      {
        id: "act_add_product",
        icon: "add-circle-outline",
        title: "Add a product",
        subtitle: "Photos, price, sizes and colours",
        keywords: "new create piece",
        run: () => router.push("/products/create"),
      },
      {
        id: "act_orders",
        icon: "receipt-outline",
        title: "Orders",
        subtitle: "Accept, pack and ship",
        keywords: "customers buyers",
        run: () => router.push("/(tabs)/orders"),
      },
      {
        id: "act_catalogue",
        icon: "pricetags-outline",
        title: "Catalogue",
        subtitle: "Prices and stock",
        keywords: "products inventory",
        run: () => router.push("/(tabs)/products"),
      },
      {
        id: "act_payouts",
        icon: "wallet-outline",
        title: "Payouts",
        subtitle: "Money waiting to be paid out",
        keywords: "balance money earnings",
        run: () => router.push("/payouts"),
      },
      {
        id: "act_settings",
        icon: "settings-outline",
        title: "Settings",
        subtitle: "Day and night, vibration, cached data",
        keywords: "theme dark light appearance haptics preferences",
        run: () => useSettingsStore.getState().openSettings(),
      },
      {
        id: "act_tour",
        icon: "compass-outline",
        title: "Welcome tour",
        subtitle: "A short look at what the app does",
        keywords: "onboarding help guide",
        run: () => useSettingsStore.getState().openOnboarding(),
      },
      {
        id: "act_sync",
        icon: "cloud-upload-outline",
        title: "Send offline changes now",
        subtitle: "Changes made without signal",
        keywords: "sync queue offline",
        run: async () => {
          await syncQueue.flushQueue(createSyncExecutor(defaultApiClient));
          syncQueue.clearSettled();
          void queryClient.invalidateQueries();
          void hapticFeedback.success();
        },
      },
    ],
    [queryClient],
  );

  const results = useMemo(
    () => searchCommands(query, actions, cachedProducts, cachedOrders),
    [query, actions, cachedProducts, cachedOrders],
  );

  if (!isOpen) {
    return null;
  }

  const dismiss = () => {
    setQuery("");
    close();
  };

  const select = (run: () => void | Promise<void>) => {
    void hapticFeedback.selection();
    dismiss();
    void run();
  };

  const typed = query.trim().length > 0;
  const nothingLoaded = cachedProducts.length === 0 && cachedOrders.length === 0;
  const rowPressed = isDark ? "rgba(243, 235, 221, 0.06)" : "rgba(22, 35, 29, 0.05)";

  const groupLabel = (label: string) => (
    <Text style={[styles.groupLabel, { color: colors.textTertiary }]}>{label}</Text>
  );

  const row = (key: string, icon: IconName, title: string, subtitle: string, run: () => void | Promise<void>, tint: string = colors.gold) => (
    <Pressable
      key={key}
      onPress={() => select(run)}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      style={({ pressed }) => [styles.row, pressed ? { backgroundColor: rowPressed } : null]}
    >
      <View style={[styles.rowIcon, { backgroundColor: colors.goldSubtle }]}>
        <Ionicons name={icon} size={18} color={tint} />
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: colors.textPrimary }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.rowSubtitle, { color: colors.textSecondary }]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
    </Pressable>
  );

  return (
    <Modal visible={isOpen} animationType="fade" transparent onRequestClose={dismiss}>
      <View style={[styles.overlay, { backgroundColor: colors.bgOverlay }]}>
        <Pressable style={styles.backdrop} onPress={dismiss} accessibilityLabel="Close search" />
        <View style={[styles.sheet, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }]}>
          <View style={[styles.searchBar, { backgroundColor: colors.bgRaised, borderColor: colors.borderSubtle }]}>
            <Ionicons name="search" size={18} color={colors.gold} />
            <TextInput
              style={[styles.searchInput, { color: colors.textPrimary }]}
              placeholder="Search orders, products or actions"
              placeholderTextColor={colors.textTertiary}
              value={query}
              onChangeText={setQuery}
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
            />
            {typed ? (
              <Pressable onPress={() => setQuery("")} hitSlop={8} accessibilityLabel="Clear search">
                <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
              </Pressable>
            ) : null}
          </View>

          <ScrollView style={styles.results} keyboardShouldPersistTaps="handled">
            {results.actions.length > 0 ? groupLabel(typed ? "ACTIONS" : "GO TO") : null}
            {results.actions.map((a) => row(a.id, a.icon, a.title, a.subtitle, a.run))}

            {results.orders.length > 0 ? groupLabel("ORDERS") : null}
            {results.orders.map((o) =>
              row(
                `ord_${o.id}`,
                orderStatusIcon(o.status),
                `${o.orderNumber} \u00B7 ${o.customer.name}`,
                `${statusTitle(o.status)} \u00B7 ${formatOrderTotal(o.currency, o.total)}`,
                () => router.push(`/orders/${o.id}`),
              ),
            )}

            {results.products.length > 0 ? groupLabel("PRODUCTS") : null}
            {results.products.map((p) =>
              row(
                `prod_${p.id}`,
                "pricetag-outline",
                p.title,
                `${p.category} \u00B7 ${formatPrice(p.currency, p.price)} \u00B7 ${p.inStock ? "In stock" : "Out of stock"}`,
                () => router.push(`/products/${p.id}`),
                p.inStock ? colors.gold : colors.textTertiary,
              ),
            )}

            {typed && resultCount(results) === 0 ? (
              <View style={styles.empty}>
                <Text style={[styles.emptyGlyph, { color: colors.gold }]}>{"\u06DE"}</Text>
                <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>Nothing matches “{query.trim()}”</Text>
                <Text style={[styles.emptyHint, { color: colors.textSecondary }]}>
                  {nothingLoaded
                    ? "Open Orders or Catalogue once and their items can be searched here."
                    : "Try an order number, a customer's name or a product title."}
                </Text>
              </View>
            ) : null}
          </ScrollView>

          <Pressable onPress={dismiss} style={[styles.cancel, { borderTopColor: colors.borderSubtle }]} accessibilityRole="button">
            <Text style={[styles.cancelText, { color: colors.textSecondary }]}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 72,
    paddingBottom: 32,
  },
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheet: {
    maxHeight: "100%",
    borderRadius: tokens.radii.sheet,
    borderWidth: 1,
    overflow: "hidden",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    margin: 14,
    paddingHorizontal: 14,
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 15,
    paddingVertical: 10,
  },
  results: {
    flexGrow: 0,
  },
  groupLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11,
    letterSpacing: 1.4,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 56,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 14.5,
  },
  rowSubtitle: {
    fontFamily: fontFamilies.body,
    fontSize: 12.5,
  },
  empty: {
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 24,
    paddingVertical: 28,
  },
  emptyGlyph: {
    fontSize: 30,
    lineHeight: 38,
  },
  emptyTitle: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
    textAlign: "center",
  },
  emptyHint: {
    fontFamily: fontFamilies.body,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: "center",
  },
  cancel: {
    alignItems: "center",
    paddingVertical: 14,
    borderTopWidth: 1,
  },
  cancelText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 14,
  },
});
