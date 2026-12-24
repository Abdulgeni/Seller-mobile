import React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { syncQueue } from "@repo/api";
import { Button, fontFamilies, hapticFeedback, tokens } from "@repo/ui";
import appConfig from "../../../app.json";
import { useAuthStore } from "../auth/authCoordinator";
import { useAppTheme } from "../theme/ThemeContext";
import { type AppearanceMode, useSettingsStore } from "./settingsStore";

type IconName = keyof typeof Ionicons.glyphMap;

const MODES: { mode: AppearanceMode; label: string; icon: IconName }[] = [
  { mode: "system", label: "System", icon: "phone-portrait-outline" },
  { mode: "light", label: "Day", icon: "sunny-outline" },
  { mode: "dark", label: "Night", icon: "moon-outline" },
];

/** The line under the appearance switch, saying what the current choice does. */
export function appearanceNote(mode: AppearanceMode): string {
  if (mode === "system") return "Follows your phone: Ivory by day, Emerald at night.";
  if (mode === "dark") return "Emerald night, easier on the eyes in the evening.";
  return "Ivory day, bright and clear in daylight.";
}

export function SettingsModal(): React.JSX.Element | null {
  const {
    isSettingsOpen,
    closeSettings,
    appearanceMode,
    setAppearanceMode,
    hapticsEnabled,
    setHaptics,
    openOnboarding,
  } = useSettingsStore();
  const vendorId = useAuthStore((s) => s.vendorId);
  const { isDark, colors } = useAppTheme();
  const queryClient = useQueryClient();

  if (!isSettingsOpen) {
    return null;
  }

  const close = () => {
    void hapticFeedback.selection();
    closeSettings();
  };

  const handleClearCache = () => {
    void hapticFeedback.warning();
    Alert.alert(
      "Clear cached data?",
      "Orders and products saved on this phone are removed and loaded again. Changes not yet sent are kept.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: () => {
            queryClient.clear();
            syncQueue.clearSettled();
          },
        },
      ],
    );
  };

  const cardStyle = [styles.card, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }];

  const sectionLabel = (label: string) => (
    <Text style={[styles.sectionLabel, { color: colors.textTertiary }]}>{label}</Text>
  );

  const rowIcon = (icon: IconName) => (
    <View style={[styles.rowIcon, { backgroundColor: colors.goldSubtle }]}>
      <Ionicons name={icon} size={18} color={colors.gold} />
    </View>
  );

  const infoRow = (label: string, value: string, last = false) => (
    <View style={[styles.infoRow, last ? styles.infoRowLast : { borderBottomColor: colors.borderSubtle, borderBottomWidth: 1 }]}>
      <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.textPrimary }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );

  return (
    <Modal visible={isSettingsOpen} animationType="slide" onRequestClose={close}>
      <View style={[styles.container, { backgroundColor: colors.bgCanvas }]}>
        <View style={[styles.header, { borderBottomColor: colors.borderSubtle }]}>
          <View>
            <Text style={[styles.eyebrow, { color: colors.gold }]}>{"\u06DE"} HALAL MARKET</Text>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Settings</Text>
          </View>
          <Pressable
            onPress={close}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close settings"
            style={[styles.closeBtn, { backgroundColor: colors.bgRaised }]}
          >
            <Ionicons name="close" size={20} color={colors.textPrimary} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {sectionLabel("APPEARANCE")}
          <View style={cardStyle}>
            <View style={[styles.segment, { backgroundColor: colors.bgRaised }]}>
              {MODES.map(({ mode, label, icon }) => {
                const selected = appearanceMode === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => {
                      void hapticFeedback.selection();
                      setAppearanceMode(mode);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[styles.segmentItem, selected ? { backgroundColor: colors.gold } : null]}
                  >
                    <Ionicons name={icon} size={16} color={selected ? colors.textInverse : colors.textSecondary} />
                    <Text
                      style={[
                        styles.segmentText,
                        { color: selected ? colors.textInverse : colors.textSecondary },
                        selected ? styles.bold : null,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.note, { color: colors.textSecondary }]}>{appearanceNote(appearanceMode)}</Text>
          </View>

          {sectionLabel("FEEL")}
          <View style={cardStyle}>
            <View style={styles.toggleRow}>
              {rowIcon("pulse-outline")}
              <View style={styles.toggleText}>
                <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>Vibration</Text>
                <Text style={[styles.note, { color: colors.textSecondary }]}>
                  A light tap when you choose, confirm or finish something.
                </Text>
              </View>
              <Switch
                value={hapticsEnabled}
                onValueChange={(on) => {
                  setHaptics(on);
                  if (on) void hapticFeedback.success();
                }}
                accessibilityLabel="Vibration"
                thumbColor={hapticsEnabled ? colors.gold : isDark ? colors.textTertiary : "#FFFFFF"}
                trackColor={{ true: colors.goldSubtle, false: colors.borderStrong }}
              />
            </View>
          </View>

          {sectionLabel("HELP")}
          <View style={cardStyle}>
            <View style={styles.toggleRow}>
              {rowIcon("compass-outline")}
              <View style={styles.toggleText}>
                <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>Welcome tour</Text>
                <Text style={[styles.note, { color: colors.textSecondary }]}>
                  Three short pages on products, orders and search.
                </Text>
              </View>
            </View>
            <Button
              title="Replay the tour"
              variant="outline"
              onPress={() => {
                closeSettings();
                openOnboarding();
              }}
            />
          </View>

          {sectionLabel("STORAGE")}
          <View style={cardStyle}>
            <View style={styles.toggleRow}>
              {rowIcon("server-outline")}
              <View style={styles.toggleText}>
                <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>Cached data</Text>
                <Text style={[styles.note, { color: colors.textSecondary }]}>
                  Clear it if something looks out of date. Changes not yet sent are kept.
                </Text>
              </View>
            </View>
            <Button title="Clear cached data" variant="danger" onPress={handleClearCache} />
          </View>

          {sectionLabel("ABOUT")}
          <View style={cardStyle}>
            {infoRow("App", appConfig.expo.name)}
            {infoRow("Version", appConfig.expo.version)}
            {infoRow("Store ID", vendorId ?? "Not signed in", true)}
          </View>

          <View style={styles.done}>
            <Button title="Done" variant="gold" size="lg" onPress={close} />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  eyebrow: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11,
    letterSpacing: 1.6,
  },
  title: {
    fontFamily: fontFamilies.displayStrong,
    fontSize: 28,
    letterSpacing: -0.5,
    marginTop: 2,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: tokens.radii.full,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    padding: 20,
    paddingBottom: 56,
    gap: 10,
  },
  sectionLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11,
    letterSpacing: 1.4,
    marginTop: 8,
    marginLeft: 4,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  segment: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 14,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 40,
    borderRadius: 11,
  },
  segmentText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13,
  },
  bold: {
    fontFamily: fontFamilies.bodyBold,
  },
  note: {
    fontFamily: fontFamilies.body,
    fontSize: 12.5,
    lineHeight: 18,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 15,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
    paddingVertical: 4,
    paddingBottom: 12,
  },
  infoRowLast: {
    paddingBottom: 0,
  },
  infoLabel: {
    fontFamily: fontFamilies.body,
    fontSize: 13.5,
  },
  infoValue: {
    flexShrink: 1,
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13.5,
  },
  done: {
    marginTop: 12,
  },
});
