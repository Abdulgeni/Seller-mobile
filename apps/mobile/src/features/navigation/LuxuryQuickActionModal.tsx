import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { fontFamilies, hapticFeedback, tokens } from "@repo/ui";
import { useCommandPaletteStore } from "../command/commandStore";
import { useSettingsStore } from "../settings/settingsStore";
import { useAppTheme } from "../theme/ThemeContext";

type IconName = keyof typeof Ionicons.glyphMap;

export interface LuxuryQuickActionModalProps {
  visible: boolean;
  onClose: () => void;
  onOpenStorefront: () => void;
}

export interface QuickAction {
  id: string;
  title: string;
  subtitle: string;
  icon: IconName;
}

/** What the gold + button offers. Each entry goes somewhere real in the app. */
export const QUICK_ACTIONS: readonly QuickAction[] = [
  { id: "add_product", title: "Add a product", subtitle: "Photos, price, sizes and colours", icon: "add-circle-outline" },
  { id: "search", title: "Search", subtitle: "Any order, product or screen", icon: "search-outline" },
  { id: "storefront", title: "Preview your store", subtitle: "See your shop the way buyers do", icon: "eye-outline" },
  { id: "payouts", title: "Payouts", subtitle: "Money waiting to be paid out", icon: "wallet-outline" },
  { id: "settings", title: "Settings", subtitle: "Day and night, vibration, cached data", icon: "settings-outline" },
];

export function LuxuryQuickActionModal({
  visible,
  onClose,
  onOpenStorefront,
}: LuxuryQuickActionModalProps): React.JSX.Element {
  const { isDark, colors } = useAppTheme();
  const openCommandPalette = useCommandPaletteStore((s) => s.open);
  const openSettings = useSettingsStore((s) => s.openSettings);

  const run: Record<string, () => void> = {
    add_product: () => router.push("/products/create"),
    search: () => openCommandPalette(),
    storefront: () => onOpenStorefront(),
    payouts: () => router.push("/payouts"),
    settings: () => openSettings(),
  };

  const handleAction = (id: string) => {
    void hapticFeedback.buttonPress();
    onClose();
    // Let the sheet start closing before the next screen or sheet opens.
    setTimeout(() => run[id]?.(), 150);
  };

  const goldEdge = isDark ? "rgba(212, 175, 106, 0.24)" : "rgba(142, 106, 40, 0.18)";

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[styles.overlay, { backgroundColor: colors.bgOverlay }]} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.bgSurface, borderColor: goldEdge }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.handleContainer}>
            <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />
          </View>

          <View style={styles.header}>
            <Text style={[styles.eyebrow, { color: colors.gold }]}>{"\u06DE"} HALAL MARKET</Text>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Quick actions</Text>
          </View>

          <View style={styles.actionList}>
            {QUICK_ACTIONS.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => handleAction(item.id)}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}. ${item.subtitle}`}
                style={({ pressed }) => [
                  styles.actionRow,
                  { backgroundColor: pressed ? colors.bgRaised : "transparent" },
                ]}
              >
                <View style={[styles.iconBox, { backgroundColor: colors.goldSubtle }]}>
                  <Ionicons name={item.icon} size={21} color={colors.gold} />
                </View>
                <View style={styles.actionContent}>
                  <Text style={[styles.actionTitle, { color: colors.textPrimary }]}>{item.title}</Text>
                  <Text style={[styles.actionSubtitle, { color: colors.textSecondary }]}>{item.subtitle}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
              </Pressable>
            ))}
          </View>

          <Pressable
            style={[styles.dismissButton, { backgroundColor: colors.bgRaised, borderColor: colors.borderSubtle }]}
            onPress={onClose}
            accessibilityRole="button"
          >
            <Text style={[styles.dismissText, { color: colors.textPrimary }]}>Close</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 16,
    paddingBottom: 28,
    paddingTop: 6,
  },
  handleContainer: {
    alignItems: "center",
    paddingVertical: 6,
  },
  handle: {
    width: 44,
    height: 4,
    borderRadius: 2,
  },
  header: {
    paddingHorizontal: 8,
    marginTop: 8,
    marginBottom: 12,
  },
  eyebrow: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11,
    letterSpacing: 1.6,
  },
  title: {
    fontFamily: fontFamilies.displayStrong,
    fontSize: 24,
    letterSpacing: -0.4,
    marginTop: 2,
  },
  actionList: {
    gap: 2,
    marginBottom: 16,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 60,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 16,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  actionContent: {
    flex: 1,
    gap: 2,
  },
  actionTitle: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 15,
  },
  actionSubtitle: {
    fontFamily: fontFamilies.body,
    fontSize: 12.5,
  },
  dismissButton: {
    borderRadius: tokens.radii.full,
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
  },
  dismissText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
  },
});
