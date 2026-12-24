import React, { useEffect, useState } from "react";
import * as LocalAuthentication from "expo-local-authentication";
import { router } from "expo-router";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { syncQueue } from "@repo/api";
import { Button, fontFamilies, hapticFeedback, tokens } from "@repo/ui";
import type { AppearanceMode } from "../../features/settings/settingsStore";
import { useAppTheme } from "../../features/theme/ThemeContext";

type IconName = keyof typeof Ionicons.glyphMap;

const THEME_OPTIONS: { label: string; mode: AppearanceMode; icon: IconName }[] = [
  { label: "Day", mode: "light", icon: "sunny-outline" },
  { label: "Night", mode: "dark", icon: "moon-outline" },
  { label: "System", mode: "system", icon: "phone-portrait-outline" },
];

// The payment methods the storefront takes. No live status or uptime is shown,
// because the app has no data source for either.
const PAYMENT_METHODS: { name: string; provider: string; icon: IconName }[] = [
  { name: "Telebirr", provider: "Ethio Telecom", icon: "phone-portrait-outline" },
  { name: "CBE Birr", provider: "Commercial Bank of Ethiopia", icon: "business-outline" },
  { name: "M-Pesa", provider: "Safaricom Ethiopia", icon: "flash-outline" },
];

export default function OpsScreen(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const { colors, appearanceMode, setAppearanceMode } = useAppTheme();
  const [pendingCount, setPendingCount] = useState(0);
  const [mockFailureActive, setMockFailureActive] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    LocalAuthentication.hasHardwareAsync()
      .then((hasHw) => {
        setBiometricSupported(hasHw);
      })
      .catch(() => setBiometricSupported(false));

    return syncQueue.subscribe((count) => {
      setPendingCount(count);
    });
  }, []);

  const handleSimulateSync = async () => {
    hapticFeedback.buttonPress();
    setIsSyncing(true);
    try {
      const result = await syncQueue.flushQueue(async () => {
        // Simulated flush
      });
      hapticFeedback.success();
      Alert.alert("Sync finished", `Processed: ${result.processed}, failed: ${result.failed}`);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleTestBiometrics = async () => {
    hapticFeedback.buttonPress();
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: "Confirm it's you",
      fallbackLabel: "Use passcode",
    });

    if (result.success) {
      hapticFeedback.success();
      Alert.alert("Biometrics work", "Face ID or fingerprint unlocked successfully on this phone.");
    } else {
      hapticFeedback.warning();
      Alert.alert("Not verified", result.error || "Could not verify your identity.");
    }
  };

  const handleSimulateIncomingOrder = () => {
    hapticFeedback.buttonPress();
    Alert.alert(
      "Test order alert",
      "This is a test. Real orders arrive as notifications. Open a sample order to see what a seller sees.",
      [
        { text: "Dismiss", style: "cancel" },
        { text: "Open sample order", onPress: () => router.push("/orders/ord_1") },
      ]
    );
  };

  const cardStyle = [styles.card, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }];

  const sectionLabel = (text: string) => (
    <Text style={[styles.sectionLabel, { color: colors.textSecondary }]} accessibilityRole="header">
      {text}
    </Text>
  );

  const cardTitle = (icon: IconName, title: string, right?: React.ReactNode) => (
    <View style={styles.cardHeaderRow}>
      <View style={styles.cardTitleWrap}>
        <View style={[styles.cardIcon, { backgroundColor: colors.goldSubtle }]}>
          <Ionicons name={icon} size={16} color={colors.gold} />
        </View>
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{title}</Text>
      </View>
      {right}
    </View>
  );

  const pill = (text: string, tone: "good" | "warn" | "neutral") => {
    const bg = tone === "good" ? colors.accentSubtle : tone === "warn" ? colors.goldSubtle : colors.bgRaised;
    const fg = tone === "good" ? colors.accent : tone === "warn" ? colors.gold : colors.textSecondary;
    return (
      <View style={[styles.pill, { backgroundColor: bg }]}>
        <Text style={[styles.pillText, { color: fg }]}>{text}</Text>
      </View>
    );
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.bgCanvas }}
      contentContainerStyle={[styles.container, { paddingTop: Math.max(insets.top, 16) + 4 }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Title */}
      <View style={styles.titleBlock}>
        <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>Settings, payments and security</Text>
        <Text style={[styles.screenTitle, { color: colors.textPrimary }]}>Vault & Ops</Text>
      </View>

      {/* Appearance */}
      {sectionLabel("APPEARANCE")}
      <View style={cardStyle}>
        {cardTitle("color-palette-outline", "Theme")}
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          Ivory by day, emerald by night. System follows your phone.
        </Text>
        <View style={[styles.segmented, { backgroundColor: colors.bgRaised }]} accessibilityRole="radiogroup">
          {THEME_OPTIONS.map((opt) => {
            const isSelected = appearanceMode === opt.mode;
            const tint = isSelected ? colors.textInverse : colors.textPrimary;
            return (
              <Pressable
                key={opt.mode}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={`${opt.label} theme`}
                onPress={() => {
                  hapticFeedback.selection();
                  setAppearanceMode(opt.mode);
                }}
                style={[styles.segment, isSelected ? { backgroundColor: colors.gold } : null]}
              >
                <Ionicons name={opt.icon} size={15} color={isSelected ? tint : colors.textSecondary} />
                <Text style={[styles.segmentText, isSelected ? styles.textBold : null, { color: tint }]}>{opt.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Payments */}
      {sectionLabel("PAYMENTS")}
      <View style={cardStyle}>
        {cardTitle("card-outline", "Payment methods")}
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          Buyers can pay with these Ethiopian mobile and bank rails.
        </Text>
        <View style={styles.methodList}>
          {PAYMENT_METHODS.map((m, index) => (
            <View
              key={m.name}
              style={[
                styles.methodRow,
                index > 0 ? { borderTopColor: colors.borderSubtle, borderTopWidth: StyleSheet.hairlineWidth } : null,
              ]}
            >
              <View style={[styles.methodIcon, { backgroundColor: colors.bgRaised }]}>
                <Ionicons name={m.icon} size={16} color={colors.textPrimary} />
              </View>
              <View style={styles.methodText}>
                <Text style={[styles.methodName, { color: colors.textPrimary }]}>{m.name}</Text>
                <Text style={[styles.methodSub, { color: colors.textSecondary }]}>{m.provider}</Text>
              </View>
            </View>
          ))}
        </View>
        <Pressable
          onPress={() => {
            hapticFeedback.selection();
            router.push("/payouts");
          }}
          accessibilityRole="button"
          accessibilityLabel="Open payouts and settlement accounts"
          style={[styles.linkRow, { backgroundColor: colors.goldSubtle }]}
        >
          <Ionicons name="wallet-outline" size={17} color={colors.gold} />
          <Text style={[styles.linkText, { color: colors.textPrimary }]}>Payouts & accounts</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.gold} />
        </Pressable>
      </View>

      {/* Security */}
      {sectionLabel("SECURITY")}
      <View style={cardStyle}>
        {cardTitle(
          "finger-print-outline",
          "Biometric unlock",
          pill(biometricSupported ? "Available" : "Not available", biometricSupported ? "good" : "neutral"),
        )}
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          {biometricSupported
            ? "Check that Face ID or fingerprint works on this phone."
            : "This phone has no Face ID or fingerprint sensor set up."}
        </Text>
        <Button
          title="Test Face ID or fingerprint"
          variant="gold"
          disabled={!biometricSupported}
          onPress={() => void handleTestBiometrics()}
        />
      </View>

      {/* Developer tools */}
      <View style={styles.devHeader}>
        {sectionLabel("DEVELOPER TOOLS")}
        <Text style={[styles.devNote, { color: colors.textSecondary }]}>For testing the app. Sellers can ignore these.</Text>
      </View>

      <View style={cardStyle}>
        {cardTitle(
          "sync-outline",
          "Offline change queue",
          pill(`${pendingCount} pending`, pendingCount > 0 ? "warn" : "good"),
        )}
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          Changes made without signal wait here and are sent once, in order, when you are back online.
        </Text>
        <View style={styles.btnRow}>
          <View style={styles.btnHalf}>
            <Button title={isSyncing ? "Syncing" : "Sync now"} variant="gold" loading={isSyncing} onPress={() => void handleSimulateSync()} />
          </View>
          <View style={styles.btnHalf}>
            <Button
              title="Clear settled"
              variant="outline"
              onPress={() => {
                hapticFeedback.selection();
                syncQueue.clearSettled();
                Alert.alert("Settled changes cleared", "Changes that already reached the server were removed from the queue.");
              }}
            />
          </View>
        </View>
      </View>

      <View style={cardStyle}>
        {cardTitle("notifications-outline", "Order alerts")}
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          Show a sample new-order alert with sound and vibration.
        </Text>
        <Button title="Send a test order alert" variant="outline" onPress={handleSimulateIncomingOrder} />
      </View>

      <View style={cardStyle}>
        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <View style={styles.cardTitleWrap}>
              <View style={[styles.cardIcon, { backgroundColor: mockFailureActive ? colors.criticalSubtle : colors.bgRaised }]}>
                <Ionicons name="flash-off-outline" size={16} color={mockFailureActive ? colors.critical : colors.textSecondary} />
              </View>
              <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Simulate network faults</Text>
            </View>
            <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
              Makes most requests fail with 503 so you can check offline fallbacks.
            </Text>
          </View>
          <Switch
            value={mockFailureActive}
            onValueChange={(val) => {
              hapticFeedback.selection();
              setMockFailureActive(val);
              process.env["MOCK_FAILURE_RATE"] = val ? "0.8" : "0.0";
            }}
            trackColor={{ false: colors.borderStrong, true: colors.critical }}
            thumbColor={colors.bgSurface}
            ios_backgroundColor={colors.borderStrong}
            accessibilityLabel="Simulate network faults"
          />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingBottom: 130,
    gap: 12,
  },
  titleBlock: {
    gap: 2,
    marginBottom: 4,
  },
  eyebrow: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12.5,
  },
  screenTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.6,
  },
  sectionLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 10.5,
    letterSpacing: 1.6,
    marginTop: 10,
  },
  devHeader: {
    gap: 2,
  },
  devNote: {
    fontFamily: fontFamilies.body,
    fontSize: 12,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  cardTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexShrink: 1,
  },
  cardIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 18,
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  cardDesc: {
    fontFamily: fontFamilies.body,
    fontSize: 13,
    lineHeight: 19,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: tokens.radii.full,
  },
  pillText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11,
  },
  segmented: {
    flexDirection: "row",
    padding: 4,
    borderRadius: tokens.radii.full,
  },
  segment: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 40,
    borderRadius: tokens.radii.full,
  },
  segmentText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13,
  },
  textBold: {
    fontFamily: fontFamilies.bodyBold,
  },
  methodList: {
    marginTop: -2,
  },
  methodRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  methodIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  methodText: {
    flex: 1,
    gap: 1,
  },
  methodName: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
  },
  methodSub: {
    fontFamily: fontFamilies.body,
    fontSize: 12,
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: tokens.radii.lg,
  },
  linkText: {
    flex: 1,
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
  },
  btnRow: {
    flexDirection: "row",
    gap: 10,
  },
  btnHalf: {
    flex: 1,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  switchText: {
    flex: 1,
    gap: 8,
  },
});
