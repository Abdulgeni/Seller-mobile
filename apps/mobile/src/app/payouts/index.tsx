import React from "react";
import { useQuery } from "@tanstack/react-query";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { defaultApiClient, queryKeys } from "@repo/api";
import { Button, fontFamilies, Skeleton, t, tokens } from "@repo/ui";
import { formatMoney } from "../../features/dashboard/dashboardFormat";
import { BiometricGate } from "../../features/security/BiometricGate";
import { useBiometricSecurityStore } from "../../features/security/biometricAuth";
import { useAppTheme } from "../../features/theme/ThemeContext";

// The pending amount comes from the same dashboard figures as the Home tab, so the two never
// disagree. The app has no payouts API yet, so it does not invent a balance, an account,
// a settlement date or past settlements, and it says so instead.
const hero = tokens.colors.dark;

type IconName = keyof typeof Ionicons.glyphMap;

export default function PayoutsScreen(): React.JSX.Element {
  const lock = useBiometricSecurityStore((s) => s.lock);
  const { colors } = useAppTheme();

  const { data: kpis, isLoading } = useQuery({
    queryKey: queryKeys.dashboard.kpis(),
    queryFn: () => defaultApiClient.getDashboardKpis(),
  });

  const cardStyle = [styles.card, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }];

  const emptyRow = (icon: IconName, title: string, body: string) => (
    <View style={styles.emptyRow}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.bgRaised }]}>
        <Ionicons name={icon} size={18} color={colors.textSecondary} />
      </View>
      <View style={styles.emptyText}>
        <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>{title}</Text>
        <Text style={[styles.emptyBody, { color: colors.textSecondary }]}>{body}</Text>
      </View>
    </View>
  );

  return (
    <BiometricGate title="Payouts">
      <ScrollView style={{ backgroundColor: colors.bgCanvas }} contentContainerStyle={styles.container}>
        <View style={styles.topBar}>
          <View style={[styles.sessionPill, { backgroundColor: colors.accentSubtle }]}>
            <Ionicons name="shield-checkmark" size={14} color={colors.accent} />
            <Text style={[styles.sessionText, { color: colors.accent }]}>Unlocked for this session</Text>
          </View>
          <Button title="Lock" variant="outline" size="sm" onPress={lock} />
        </View>

        {/* Pending payout */}
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>{t("dashboard.pendingPayouts").toUpperCase()}</Text>
          {isLoading || !kpis ? (
            <Skeleton height={44} width="70%" borderRadius={tokens.radii.md} />
          ) : (
            <Text style={styles.heroAmount}>{formatMoney(kpis.currency, kpis.pendingPayoutAmount)}</Text>
          )}
          <Text style={styles.heroNote}>Sales that are settled and waiting to be paid out to you.</Text>
          <View style={styles.heroDivider} />
          <Button title="Request payout" variant="gold" disabled onPress={() => {}} />
          <Text style={styles.heroCaption}>Payout requests aren't connected in this version of the app yet.</Text>
        </View>

        {/* Account */}
        <View style={cardStyle}>
          <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>PAYOUT ACCOUNT</Text>
          {emptyRow(
            "wallet-outline",
            "No payout account on file",
            "Adding a Telebirr or CBE Birr account isn't available in the app yet.",
          )}
          <View style={[styles.feeRow, { borderTopColor: colors.borderSubtle }]}>
            <Text style={[styles.feeLabel, { color: colors.textSecondary }]}>Platform fee</Text>
            <Text style={[styles.feeValue, { color: colors.textPrimary }]}>0% {"\u00B7"} single-vendor store</Text>
          </View>
        </View>

        {/* History */}
        <View style={cardStyle}>
          <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>SETTLEMENTS</Text>
          {emptyRow("time-outline", "No settlements yet", "Completed payouts will be listed here with their dates and amounts.")}
        </View>
      </ScrollView>
    </BiometricGate>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    paddingBottom: 48,
    gap: 16,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  sessionPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: tokens.radii.full,
    flexShrink: 1,
  },
  sessionText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 12,
  },
  heroCard: {
    backgroundColor: hero.bgSurface,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(212, 175, 106, 0.34)",
    padding: 22,
    gap: 10,
  },
  heroLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11,
    letterSpacing: 1.8,
    color: hero.gold,
  },
  heroAmount: {
    fontFamily: fontFamilies.display,
    fontSize: 40,
    lineHeight: 48,
    letterSpacing: -1,
    color: hero.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  heroNote: {
    fontFamily: fontFamilies.body,
    fontSize: 13,
    lineHeight: 19,
    color: hero.textSecondary,
  },
  heroDivider: {
    height: 1,
    backgroundColor: "rgba(212, 175, 106, 0.20)",
    marginVertical: 6,
  },
  heroCaption: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12,
    lineHeight: 17,
    color: hero.textSecondary,
    textAlign: "center",
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  cardLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 10.5,
    letterSpacing: 1.6,
  },
  emptyRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  emptyIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    flex: 1,
    gap: 3,
  },
  emptyTitle: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14.5,
  },
  emptyBody: {
    fontFamily: fontFamilies.body,
    fontSize: 13,
    lineHeight: 19,
  },
  feeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 12,
  },
  feeLabel: {
    fontFamily: fontFamilies.body,
    fontSize: 13,
  },
  feeValue: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13,
    flexShrink: 1,
    textAlign: "right",
  },
});
