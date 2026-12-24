import React, { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button, fontFamilies, hapticFeedback, tokens, UiSchemeProvider } from "@repo/ui";
import { useSettingsStore } from "../settings/settingsStore";

type IconName = keyof typeof Ionicons.glyphMap;

export interface OnboardingStep {
  icon: IconName;
  eyebrow: string;
  title: string;
  body: string;
  points: string[];
}

// Every line here describes something the app does today.
export const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  {
    icon: "pricetags-outline",
    eyebrow: "YOUR CATALOGUE",
    title: "Add a piece in a minute",
    body: "Take photos or pick them from your library, set the price and stock, then add sizes and colours.",
    points: [
      "Photos are made smaller than 200 KB before they upload",
      "Sizes and colours become variants in one tap",
      "Your draft is saved while you type",
    ],
  },
  {
    icon: "receipt-outline",
    eyebrow: "ORDERS",
    title: "Every order, step by step",
    body: "Accept, pack and ship from the order page. Each step is added to the order's timeline.",
    points: [
      "See what the buyer paid, item by item",
      "Cancelling always asks you to confirm",
      "Changes made without signal are sent when you are back online",
    ],
  },
  {
    icon: "search-outline",
    eyebrow: "FIND ANYTHING",
    title: "Search from anywhere",
    body: "Tap the gold + in the dock, then Search, to jump to any order, product or screen.",
    points: [
      "Search by order number, customer or product name",
      "Settings has day and night, vibration and this tour",
    ],
  },
];

// The welcome tour is a brand moment, so it always uses the Emerald night palette.
const c = tokens.colors.dark;

export function OnboardingModal(): React.JSX.Element | null {
  const { isOnboardingOpen, completeOnboarding } = useSettingsStore();
  const [index, setIndex] = useState(0);

  if (!isOnboardingOpen) {
    return null;
  }

  const step = ONBOARDING_STEPS[index] ?? ONBOARDING_STEPS[0]!;
  const isLast = index === ONBOARDING_STEPS.length - 1;

  const finish = () => {
    setIndex(0);
    completeOnboarding();
  };

  const handleNext = () => {
    void hapticFeedback.selection();
    if (isLast) {
      void hapticFeedback.success();
      finish();
    } else {
      setIndex((i) => i + 1);
    }
  };

  return (
    <Modal visible={isOnboardingOpen} animationType="slide" onRequestClose={finish}>
      <UiSchemeProvider scheme="dark">
        <View style={[styles.container, { backgroundColor: c.bgCanvas }]}>
          <View style={styles.topBar}>
            <Text style={[styles.brand, { color: c.gold }]}>{"\u06DE"} HALAL MARKET</Text>
            <Pressable
              onPress={() => {
                void hapticFeedback.selection();
                finish();
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Skip the tour"
            >
              <Text style={[styles.skip, { color: c.textSecondary }]}>Skip</Text>
            </Pressable>
          </View>

          <View style={styles.progressRow}>
            {ONBOARDING_STEPS.map((s, i) => (
              <View
                key={s.eyebrow}
                style={[
                  styles.progressBar,
                  { backgroundColor: i <= index ? c.gold : c.borderStrong },
                ]}
              />
            ))}
          </View>

          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.emblemWrap}>
              <View style={[styles.emblemRing, { borderColor: "rgba(212, 175, 106, 0.22)" }]}>
                <View style={[styles.emblem, { backgroundColor: c.goldSubtle, borderColor: c.gold }]}>
                  <Ionicons name={step.icon} size={34} color={c.gold} />
                </View>
              </View>
            </View>

            <Text style={[styles.eyebrow, { color: c.gold }]}>
              {step.eyebrow} {"\u00B7"} {index + 1} OF {ONBOARDING_STEPS.length}
            </Text>
            <Text style={[styles.title, { color: c.textPrimary }]}>{step.title}</Text>
            <Text style={[styles.body, { color: c.textSecondary }]}>{step.body}</Text>

            <View style={[styles.pointsCard, { backgroundColor: c.bgSurface, borderColor: "rgba(212, 175, 106, 0.18)" }]}>
              {step.points.map((point) => (
                <View key={point} style={styles.pointRow}>
                  <Ionicons name="checkmark-circle" size={18} color={c.accent} />
                  <Text style={[styles.pointText, { color: c.textPrimary }]}>{point}</Text>
                </View>
              ))}
            </View>

            {isLast ? (
              <View style={[styles.permission, { backgroundColor: c.bgRaised }]}>
                <Ionicons name="lock-closed-outline" size={16} color={c.textSecondary} />
                <Text style={[styles.permissionText, { color: c.textSecondary }]}>
                  Halal Market asks to send notifications so new orders reach you, and asks for the camera only
                  when you take a product photo. You can change both in your phone's settings.
                </Text>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            {index > 0 ? (
              <View style={styles.backBtn}>
                <Button
                  title="Back"
                  variant="outline"
                  onPress={() => {
                    void hapticFeedback.selection();
                    setIndex((i) => i - 1);
                  }}
                />
              </View>
            ) : null}
            <View style={styles.nextBtn}>
              <Button title={isLast ? "Start selling" : "Next"} variant="gold" size="lg" onPress={handleNext} />
            </View>
          </View>
        </View>
      </UiSchemeProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  brand: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 12,
    letterSpacing: 1.8,
  },
  skip: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 14,
  },
  progressRow: {
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 24,
    marginTop: 16,
  },
  progressBar: {
    flex: 1,
    height: 3,
    borderRadius: 2,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 36,
    paddingBottom: 24,
    gap: 14,
  },
  emblemWrap: {
    alignItems: "center",
    marginBottom: 12,
  },
  emblemRing: {
    width: 132,
    height: 132,
    borderRadius: 66,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emblem: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11.5,
    letterSpacing: 1.6,
    textAlign: "center",
  },
  title: {
    fontFamily: fontFamilies.displayStrong,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.6,
    textAlign: "center",
  },
  body: {
    fontFamily: fontFamilies.body,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginBottom: 6,
  },
  pointsCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  pointRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  pointText: {
    flex: 1,
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
  },
  permission: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderRadius: 16,
  },
  permissionText: {
    flex: 1,
    fontFamily: fontFamilies.body,
    fontSize: 12.5,
    lineHeight: 18,
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 24,
    paddingBottom: 28,
    paddingTop: 8,
  },
  backBtn: {
    flex: 1,
  },
  nextBtn: {
    flex: 2,
  },
});
