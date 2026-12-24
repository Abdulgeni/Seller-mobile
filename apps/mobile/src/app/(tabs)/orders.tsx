import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { FlashList } from "@shopify/flash-list";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { defaultApiClient, queryKeys } from "@repo/api";
import type { Order, OrderStatus } from "@repo/schemas";
import { EmptyState, fontFamilies, hapticFeedback, Skeleton, t, tokens } from "@repo/ui";
import { OrderListCard } from "../../features/orders/OrderListCard";
import { useAppTheme } from "../../features/theme/ThemeContext";

interface StatusFilterOption {
  label: string;
  value?: OrderStatus | undefined;
}

const STATUS_FILTERS: StatusFilterOption[] = [
  { label: t("orders.filterAll") },
  { label: t("orders.filterNew"), value: "NEW" },
  { label: t("orders.filterAccepted"), value: "ACCEPTED" },
  { label: t("orders.filterPacked"), value: "PACKED" },
  { label: t("orders.filterShipped"), value: "SHIPPED" },
  { label: t("orders.filterDelivered"), value: "DELIVERED" },
  { label: t("orders.filterCancelled"), value: "CANCELLED" },
];

type DateFilterKey = "ALL" | "TODAY" | "WEEK";
const DATE_FILTERS: { label: string; key: DateFilterKey }[] = [
  { label: "All time", key: "ALL" },
  { label: "Today", key: "TODAY" },
  { label: "Last 7 days", key: "WEEK" },
];

export default function OrdersScreen(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const [selectedStatus, setSelectedStatus] = useState<OrderStatus | undefined>(undefined);
  const [dateFilter, setDateFilter] = useState<DateFilterKey>("ALL");
  const [search, setSearch] = useState("");

  const { data: orders = [], isLoading, isError, error, isStale, refetch } = useQuery({
    queryKey: [...queryKeys.orders.lists(), { status: selectedStatus, search: search || undefined, dateFilter }],
    queryFn: () => {
      let startDate: string | undefined = undefined;
      if (dateFilter === "TODAY") {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        startDate = d.toISOString();
      } else if (dateFilter === "WEEK") {
        startDate = new Date(Date.now() - 7 * 86400000).toISOString();
      }

      return defaultApiClient.getOrders({
        status: selectedStatus,
        search: search || undefined,
        startDate,
      });
    },
  });

  const filtersActive = selectedStatus !== undefined || dateFilter !== "ALL" || search.length > 0;
  const dateLabel = DATE_FILTERS.find((d) => d.key === dateFilter)?.label.toLowerCase() ?? "";
  const countLine = isLoading
    ? t("common.loading")
    : `${orders.length} ${orders.length === 1 ? "order" : "orders"} \u00B7 ${dateLabel}`;

  const resetFilters = () => {
    hapticFeedback.selection();
    setSelectedStatus(undefined);
    setDateFilter("ALL");
    setSearch("");
  };

  const renderOrderItem = ({ item }: { item: Order }) => <OrderListCard order={item} />;

  return (
    <View style={[styles.container, { backgroundColor: colors.bgCanvas, paddingTop: Math.max(insets.top, 16) + 4 }]}>
      {/* Title */}
      <View style={styles.titleBlock}>
        <Text style={[styles.countLine, { color: colors.textSecondary }]}>{countLine}</Text>
        <Text style={[styles.screenTitle, { color: colors.textPrimary }]}>{t("orders.title")}</Text>
      </View>

      {/* Search */}
      <View style={[styles.searchBar, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }]}>
        <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
        <TextInput
          placeholder={t("orders.searchPlaceholder")}
          placeholderTextColor={colors.textTertiary}
          value={search}
          onChangeText={setSearch}
          style={[styles.searchInput, { color: colors.textPrimary }]}
          accessibilityLabel="Search orders"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        {search.length > 0 && (
          <Pressable
            onPress={() => setSearch("")}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
          </Pressable>
        )}
      </View>

      {/* Date range: one segmented control */}
      <View style={[styles.segmented, { backgroundColor: colors.bgRaised }]} accessibilityRole="tablist">
        {DATE_FILTERS.map((df) => {
          const isSelected = dateFilter === df.key;
          return (
            <Pressable
              key={df.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              onPress={() => {
                hapticFeedback.selection();
                setDateFilter(df.key);
              }}
              style={[
                styles.segment,
                isSelected ? { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle } : null,
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  isSelected ? styles.textBold : null,
                  { color: isSelected ? colors.textPrimary : colors.textSecondary },
                ]}
              >
                {df.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Status chips */}
      <View style={styles.chipsWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
          {STATUS_FILTERS.map((chip) => {
            const isSelected = selectedStatus === chip.value;
            return (
              <Pressable
                key={chip.label}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Show ${chip.label.toLowerCase()} orders`}
                onPress={() => {
                  hapticFeedback.selection();
                  setSelectedStatus(chip.value);
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: isSelected ? colors.gold : colors.bgSurface,
                    borderColor: isSelected ? colors.gold : colors.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    isSelected ? styles.textBold : null,
                    { color: isSelected ? colors.textInverse : colors.textPrimary },
                  ]}
                >
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Offline cache notice */}
      {isStale && !isLoading && orders.length > 0 && (
        <View style={[styles.staleBanner, { backgroundColor: colors.warningSubtle, borderColor: colors.warning }]}>
          <Ionicons name="cloud-offline-outline" size={14} color={colors.warning} />
          <Text style={[styles.staleText, { color: colors.warning }]}>Offline cache active (showing cached orders)</Text>
        </View>
      )}

      {isLoading ? (
        <View style={styles.skeletons}>
          <Skeleton height={150} borderRadius={tokens.radii.xl} />
          <Skeleton height={150} borderRadius={tokens.radii.xl} />
          <Skeleton height={150} borderRadius={tokens.radii.xl} />
        </View>
      ) : isError ? (
        <EmptyState
          title="Order sync error"
          description={error instanceof Error ? error.message : "Failed to load orders"}
          actionTitle={t("common.retry")}
          onAction={() => refetch()}
        />
      ) : orders.length === 0 ? (
        filtersActive ? (
          <EmptyState
            title={t("orders.empty")}
            description="No orders match the current status, date and search filters."
            actionTitle="Reset filters"
            onAction={resetFilters}
          />
        ) : (
          <EmptyState title={t("orders.empty")} description="New orders from your storefront appear here." />
        )
      ) : (
        <FlashList
          data={orders}
          renderItem={renderOrderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 120 }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
  },
  titleBlock: {
    gap: 2,
    marginBottom: 14,
  },
  countLine: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12.5,
  },
  screenTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.6,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 50,
    paddingHorizontal: 16,
    borderRadius: tokens.radii.full,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontFamily: fontFamilies.body,
    fontSize: 14,
    paddingVertical: 0,
  },
  segmented: {
    flexDirection: "row",
    padding: 4,
    borderRadius: tokens.radii.full,
    marginTop: 12,
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 36,
    borderRadius: tokens.radii.full,
    borderWidth: 1,
    borderColor: "transparent",
  },
  segmentText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 12.5,
  },
  textBold: {
    fontFamily: fontFamilies.bodyBold,
  },
  chipsWrap: {
    marginTop: 10,
    marginBottom: 12,
    marginHorizontal: -20,
  },
  chipsScroll: {
    gap: 8,
    paddingHorizontal: 20,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: tokens.radii.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  chipText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13,
  },
  staleBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: tokens.radii.md,
    borderLeftWidth: 3,
    marginBottom: 10,
  },
  staleText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 11.5,
    flexShrink: 1,
  },
  skeletons: {
    gap: 12,
  },
});
