import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { defaultApiClient, queryKeys } from "@repo/api";
import {
  Badge,
  EmptyState,
  fontFamilies,
  hapticFeedback,
  NumericRoll,
  Skeleton,
  SparklineChart,
  t,
  TibebBand,
  tokens,
} from "@repo/ui";
import { useCommandPaletteStore } from "../../features/command/commandStore";
import { buildRevenueBars, formatMoney, formatTrend } from "../../features/dashboard/dashboardFormat";
import { useNotificationStore } from "../../features/notifications/notificationStore";
import { StorefrontPreviewModal } from "../../features/storefront/StorefrontPreviewModal";
import { useAppTheme } from "../../features/theme/ThemeContext";

// The treasury card is deep emerald in both day and night: it is the one dark,
// gold-edged surface on the screen, so money always reads first.
const hero = tokens.colors.dark;

type IconName = React.ComponentProps<typeof Ionicons>["name"];

export default function DashboardScreen(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const { colors, isDark, toggleTheme } = useAppTheme();
  const [showStorefrontPreview, setShowStorefrontPreview] = useState(false);
  const unreadNotificationCount = useNotificationStore((s) => s.unreadCount);

  const { data: kpis, isLoading, isError, error, refetch } = useQuery({
    queryKey: queryKeys.dashboard.kpis(),
    queryFn: () => defaultApiClient.getDashboardKpis(),
  });

  const { data: insights } = useQuery({
    queryKey: queryKeys.insights.overview(),
    queryFn: () => defaultApiClient.getInsightsOverview(),
  });

  const topPadding = Math.max(insets.top, 16) + tokens.spacing.xs;

  if (isLoading) {
    return (
      <View style={[styles.container, { paddingTop: topPadding, backgroundColor: colors.bgCanvas }]}>
        <Skeleton height={44} width="60%" borderRadius={tokens.radii.full} />
        <Skeleton height={36} width="70%" borderRadius={tokens.radii.md} />
        <Skeleton height={250} borderRadius={tokens.radii.sheet + 4} />
        <View style={styles.kpiGrid}>
          <View style={styles.kpiSkeleton}>
            <Skeleton height={140} borderRadius={tokens.radii.xl} />
          </View>
          <View style={styles.kpiSkeleton}>
            <Skeleton height={140} borderRadius={tokens.radii.xl} />
          </View>
        </View>
        <Skeleton height={210} borderRadius={tokens.radii.sheet} />
      </View>
    );
  }

  if (isError || !kpis) {
    return (
      <View style={[styles.container, { paddingTop: topPadding, backgroundColor: colors.bgCanvas }]}>
        <EmptyState
          title={t("common.error")}
          description={error instanceof Error ? error.message : "Failed to load dashboard KPIs"}
          actionTitle={t("common.retry")}
          onAction={() => refetch()}
        />
      </View>
    );
  }

  const trend = formatTrend(kpis.revenueChangePercent);
  const bars = buildRevenueBars(kpis.revenue7DaysSeries);
  const todayLabel = new Date().toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long" });
  const goldEdge = isDark ? "rgba(212, 175, 106, 0.28)" : "rgba(142, 106, 40, 0.22)";

  const iconButton = (
    label: string,
    icon: IconName,
    onPress: () => void,
    showDot = false,
  ): React.JSX.Element => (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={[styles.headerIconButton, { backgroundColor: colors.bgSurface, borderColor: goldEdge }]}
    >
      <Ionicons name={icon} size={18} color={colors.textPrimary} />
      {showDot && <View style={[styles.notificationDot, { backgroundColor: colors.gold, borderColor: colors.bgSurface }]} />}
    </TouchableOpacity>
  );

  const quickActions: { label: string; icon: IconName; a11y: string; onPress: () => void }[] = [
    {
      label: "Add product",
      icon: "add",
      a11y: "Add a product",
      onPress: () => router.push("/products/create"),
    },
    {
      label: "Buyer view",
      icon: "eye-outline",
      a11y: "Preview your storefront as a buyer",
      onPress: () => setShowStorefrontPreview(true),
    },
    {
      label: "Payouts",
      icon: "wallet-outline",
      a11y: "Open payouts",
      onPress: () => router.push("/payouts"),
    },
    {
      label: "Command",
      icon: "search",
      a11y: "Open the command palette",
      onPress: () => useCommandPaletteStore.getState().open(),
    },
  ];

  return (
    <ScrollView
      contentContainerStyle={[
        styles.container,
        { paddingTop: topPadding, paddingBottom: 120, backgroundColor: colors.bgCanvas },
      ]}
      style={{ backgroundColor: colors.bgCanvas }}
      showsVerticalScrollIndicator={false}
    >
      {/* Brand header */}
      <View style={styles.headerRow}>
        <View style={styles.brandBox}>
          <View style={[styles.emblem, { borderColor: colors.gold, backgroundColor: colors.bgSurface }]}>
            <Text style={[styles.emblemGlyph, { color: colors.gold }]}>{"\u06DE"}</Text>
          </View>
          <Text style={[styles.brandTitle, { color: colors.textPrimary }]}>Halal Market</Text>
        </View>
        <View style={styles.headerActions}>
          {iconButton(isDark ? "Switch to day mode" : "Switch to night mode", isDark ? "sunny-outline" : "moon-outline", toggleTheme)}
          {iconButton("Search command palette", "search", () => {
            hapticFeedback.buttonPress();
            useCommandPaletteStore.getState().open();
          })}
          {iconButton(
            unreadNotificationCount > 0 ? `Orders and notifications, ${unreadNotificationCount} new` : "Orders and notifications",
            "notifications-outline",
            () => {
              hapticFeedback.buttonPress();
              router.push("/orders");
            },
            unreadNotificationCount > 0,
          )}
        </View>
      </View>

      <TibebBand />

      {/* Title */}
      <View style={styles.titleBlock}>
        <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>
          {"ADDIS ABABA \u00B7 CERTIFIED PURE"}
        </Text>
        <Text style={[styles.screenTitle, { color: colors.textPrimary }]}>{t("dashboard.title")}</Text>
        <Text style={[styles.dateLine, { color: colors.textSecondary }]}>{todayLabel}</Text>
      </View>

      {/* Payment switch status */}
      <View style={[styles.statusPill, { backgroundColor: colors.accentSubtle, borderColor: colors.accent }]}>
        <View style={[styles.statusDot, { backgroundColor: colors.accent }]} />
        <Text style={[styles.statusText, { color: colors.accent }]}>
          {"Live in Addis Ababa \u00B7 Telebirr, CBE Birr & M-Pesa Active"}
        </Text>
      </View>

      {/* Treasury hero */}
      <View style={styles.heroCard}>
        <View style={[styles.heroRing, styles.heroRingOuter]} />
        <View style={[styles.heroRing, styles.heroRingInner]} />
        <Text style={styles.heroLabel}>{t("dashboard.revenueToday").toUpperCase()}</Text>
        <View style={styles.heroAmountRow}>
          <Text style={styles.heroCurrency}>{kpis.currency}</Text>
          <NumericRoll value={kpis.revenueToday} style={styles.heroValue} />
        </View>
        <View style={styles.heroTrendRow}>
          <View style={[styles.trendPill, { backgroundColor: trend.isUp ? hero.accentSubtle : hero.criticalSubtle }]}>
            <Ionicons
              name={trend.isUp ? "trending-up" : "trending-down"}
              size={13}
              color={trend.isUp ? hero.accent : hero.critical}
            />
            <Text style={[styles.trendText, { color: trend.isUp ? hero.accent : hero.critical }]}>{trend.text}</Text>
          </View>
          <Text style={styles.heroCompare}>vs {formatMoney(kpis.currency, kpis.revenueYesterday)} yesterday</Text>
        </View>

        <View style={styles.heroDivider} />

        <View style={styles.heroStats}>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatLabel}>Orders settled</Text>
            <Text style={styles.heroStatValue}>
              {kpis.ordersTodayCount}
              <Text style={styles.heroStatUnit}> today</Text>
            </Text>
          </View>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatLabel}>{t("dashboard.pendingPayouts")}</Text>
            <Text style={styles.heroStatValue}>{formatMoney(kpis.currency, kpis.pendingPayoutAmount)}</Text>
          </View>
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Open payouts"
          activeOpacity={0.88}
          style={styles.heroButton}
          onPress={() => {
            hapticFeedback.buttonPress();
            router.push("/payouts");
          }}
        >
          <Text style={styles.heroButtonText}>Payouts</Text>
          <Ionicons name="arrow-forward" size={16} color={hero.textInverse} />
        </TouchableOpacity>
      </View>

      {/* KPI tiles */}
      <View style={styles.kpiGrid}>
        <View style={[styles.kpiCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }]}>
          <View style={[styles.kpiIcon, { backgroundColor: colors.accentSubtle }]}>
            <Ionicons name="bag-handle-outline" size={18} color={colors.accent} />
          </View>
          <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>{t("dashboard.ordersToday")}</Text>
          <NumericRoll value={kpis.ordersTodayCount} style={[styles.kpiValue, { color: colors.textPrimary }]} />
          <Text style={[styles.kpiNote, { color: colors.gold }]}>
            {kpis.ordersPendingAcceptanceCount} awaiting acceptance
          </Text>
        </View>

        <View style={[styles.kpiCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }]}>
          <View style={[styles.kpiIcon, { backgroundColor: colors.warningSubtle }]}>
            <Ionicons name="cube-outline" size={18} color={colors.warning} />
          </View>
          <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>{t("dashboard.lowStock")}</Text>
          <NumericRoll value={kpis.lowStockItemsCount} style={[styles.kpiValue, { color: colors.textPrimary }]} />
          <Text style={[styles.kpiNote, { color: colors.warning }]}>Needs re-order</Text>
        </View>
      </View>

      {/* 7-day revenue */}
      <View style={[styles.sectionCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }]}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>{t("dashboard.revenueTrend")}</Text>
          <Text style={[styles.sectionHint, { color: colors.textSecondary }]}>{kpis.currency} thousands</Text>
        </View>
        <View style={styles.chartBars}>
          {bars.map((bar) => (
            <View
              key={bar.key}
              style={styles.barColumn}
              accessible
              accessibilityLabel={`${bar.label}: ${bar.valueLabel}${bar.isPeak ? ", best day" : ""}${bar.isToday ? ", today" : ""}`}
            >
              <Text
                style={[
                  styles.barValue,
                  { color: bar.isPeak ? colors.gold : colors.textSecondary },
                  bar.isPeak ? styles.barTextStrong : null,
                ]}
              >
                {bar.valueLabel}
              </Text>
              <View
                style={[
                  styles.barFill,
                  {
                    height: bar.height,
                    backgroundColor: bar.isPeak ? colors.gold : bar.isToday ? colors.accentSubtle : colors.bgRaised,
                    borderColor: bar.isToday && !bar.isPeak ? colors.accent : "transparent",
                  },
                ]}
              />
              <Text
                style={[
                  styles.barLabel,
                  { color: bar.isPeak ? colors.gold : bar.isToday ? colors.accent : colors.textSecondary },
                  bar.isPeak || bar.isToday ? styles.barTextStrong : null,
                ]}
              >
                {bar.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Stock runout forecast */}
      {insights && (
        <View style={[styles.sectionCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }]}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="sparkles" size={16} color={colors.gold} />
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Stock Runout Forecast</Text>
          </View>
          <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
            Predictive burn-rate analysis based on order velocity
          </Text>

          <View style={styles.forecastList}>
            {insights.depletionForecasts.map((f, index) => (
              <View
                key={f.productId}
                style={[
                  styles.forecastRow,
                  index > 0 ? { borderTopColor: colors.borderSubtle, borderTopWidth: StyleSheet.hairlineWidth } : null,
                ]}
              >
                <View style={styles.forecastMeta}>
                  <Text style={[styles.forecastTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                    {f.title}
                  </Text>
                  <Text style={[styles.forecastSub, { color: colors.textSecondary }]}>
                    {"Stock: "}{f.currentStock}{" \u00B7 Velocity: ~"}{f.dailyVelocity}/day
                  </Text>
                </View>
                <Badge
                  label={
                    f.urgency === "critical"
                      ? `~${f.daysUntilStockout}d RUNOUT`
                      : f.urgency === "warning"
                        ? `~${f.daysUntilStockout}d stock`
                        : "HEALTHY"
                  }
                  variant={f.urgency === "critical" ? "critical" : f.urgency === "warning" ? "warning" : "success"}
                  size="sm"
                />
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Net settlement margin */}
      {insights && (
        <View style={[styles.sectionCard, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }]}>
          <View style={styles.marginHeader}>
            <View>
              <Text style={[styles.marginLabel, { color: colors.textSecondary }]}>Net Settlement Margin</Text>
              <Text style={[styles.marginValue, { color: colors.accent }]}>
                {insights.revenueMargin.marginPercent}%
              </Text>
            </View>
            <View style={styles.marginStats}>
              <Text style={[styles.marginDetail, { color: colors.textPrimary }]}>
                Gross: {formatMoney(insights.revenueMargin.currency, insights.revenueMargin.grossRevenue)}
              </Text>
              <Text style={[styles.marginFee, { color: colors.textSecondary }]}>
                Gateway fees: -{formatMoney(insights.revenueMargin.currency, insights.revenueMargin.estimatedFees)}
              </Text>
            </View>
          </View>
          <SparklineChart data={insights.sparklineData} height={64} />
        </View>
      )}

      {/* Quick actions */}
      <View style={styles.actionsGrid}>
        {quickActions.map((action) => (
          <TouchableOpacity
            key={action.label}
            accessibilityRole="button"
            accessibilityLabel={action.a11y}
            activeOpacity={0.8}
            style={[styles.actionTile, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }]}
            onPress={() => {
              hapticFeedback.buttonPress();
              action.onPress();
            }}
          >
            <View style={[styles.actionIcon, { borderColor: goldEdge }]}>
              <Ionicons name={action.icon} size={18} color={colors.gold} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.textPrimary }]} numberOfLines={1}>
              {action.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <StorefrontPreviewModal
        visible={showStorefrontPreview}
        onClose={() => setShowStorefrontPreview(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    gap: 18,
  },

  // Header
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexShrink: 1,
  },
  emblem: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emblemGlyph: {
    fontSize: 21,
    lineHeight: 26,
  },
  brandTitle: {
    fontFamily: fontFamilies.displayStrong,
    fontSize: 20,
    letterSpacing: 0.1,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  notificationDot: {
    position: "absolute",
    top: 8,
    right: 9,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: 2,
  },

  // Title
  titleBlock: {
    gap: 4,
  },
  eyebrow: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 10,
    letterSpacing: 1.6,
  },
  screenTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.6,
  },
  dateLine: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    maxWidth: "100%",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: tokens.radii.full,
    borderWidth: 1,
    marginTop: -6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 8,
  },
  statusText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 11.5,
    flexShrink: 1,
  },

  // Treasury hero (always deep emerald)
  heroCard: {
    backgroundColor: hero.bgSurface,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(212, 175, 106, 0.34)",
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
    overflow: "hidden",
    gap: 14,
  },
  heroRing: {
    position: "absolute",
    borderWidth: 1,
  },
  heroRingOuter: {
    top: -64,
    right: -64,
    width: 184,
    height: 184,
    borderRadius: 92,
    borderColor: "rgba(212, 175, 106, 0.14)",
  },
  heroRingInner: {
    top: -32,
    right: -32,
    width: 120,
    height: 120,
    borderRadius: 60,
    borderColor: "rgba(212, 175, 106, 0.10)",
  },
  heroLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11,
    letterSpacing: 1.8,
    color: hero.gold,
  },
  heroAmountRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginTop: -4,
  },
  heroCurrency: {
    fontFamily: fontFamilies.display,
    fontSize: 20,
    color: hero.textSecondary,
  },
  heroValue: {
    fontFamily: fontFamilies.display,
    fontSize: 46,
    lineHeight: 54,
    letterSpacing: -1.4,
    color: hero.textPrimary,
    fontVariant: ["lining-nums", "tabular-nums"],
  },
  heroTrendRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: -4,
  },
  trendPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: tokens.radii.full,
  },
  trendText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 12,
  },
  heroCompare: {
    fontFamily: fontFamilies.body,
    fontSize: 12,
    color: hero.textSecondary,
  },
  heroDivider: {
    height: 1,
    backgroundColor: "rgba(212, 175, 106, 0.20)",
  },
  heroStats: {
    flexDirection: "row",
    gap: 12,
  },
  heroStat: {
    flex: 1,
    gap: 4,
  },
  heroStatLabel: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 11.5,
    color: hero.textSecondary,
  },
  heroStatValue: {
    fontFamily: fontFamilies.display,
    fontSize: 21,
    color: hero.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  heroStatUnit: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12,
    color: hero.textSecondary,
  },
  heroButton: {
    height: 50,
    borderRadius: 25,
    backgroundColor: hero.gold,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 2,
  },
  heroButtonText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 15,
    letterSpacing: 0.2,
    color: hero.textInverse,
  },

  // KPI tiles
  kpiGrid: {
    flexDirection: "row",
    gap: 12,
  },
  kpiSkeleton: {
    flex: 1,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 8,
  },
  kpiIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  kpiLabel: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 12.5,
  },
  kpiValue: {
    fontFamily: fontFamilies.display,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.4,
    fontVariant: ["tabular-nums"],
  },
  kpiNote: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 12,
  },

  // Section cards
  sectionCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 19,
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  sectionHint: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 11.5,
  },
  sectionSubtitle: {
    fontFamily: fontFamilies.body,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: -6,
  },

  // Chart
  chartBars: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 150,
    gap: 6,
  },
  barColumn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
  },
  barValue: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 10,
    fontVariant: ["tabular-nums"],
  },
  barFill: {
    width: "100%",
    maxWidth: 30,
    borderRadius: 8,
    borderWidth: 1,
  },
  barLabel: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 11,
  },
  barTextStrong: {
    fontFamily: fontFamilies.bodyBold,
  },

  // Forecast
  forecastList: {
    marginTop: 2,
  },
  forecastRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
  },
  forecastMeta: {
    flex: 1,
    marginRight: tokens.spacing.sm,
    gap: 2,
  },
  forecastTitle: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13.5,
  },
  forecastSub: {
    fontFamily: fontFamilies.body,
    fontSize: 11.5,
  },

  // Margin
  marginHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  marginLabel: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 12.5,
  },
  marginValue: {
    fontFamily: fontFamilies.display,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.4,
    fontVariant: ["tabular-nums"],
    marginTop: 2,
  },
  marginStats: {
    alignItems: "flex-end",
    gap: 3,
    flexShrink: 1,
  },
  marginDetail: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 11.5,
  },
  marginFee: {
    fontFamily: fontFamilies.body,
    fontSize: 11.5,
  },

  // Quick actions
  actionsGrid: {
    flexDirection: "row",
    gap: 10,
  },
  actionTile: {
    flex: 1,
    alignItems: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  actionLabel: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 11,
  },
});
