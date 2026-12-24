import React, { useState } from "react";
import { router } from "expo-router";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button, fontFamilies, tokens } from "@repo/ui";
import { useAuthStore } from "../auth/authCoordinator";
import { useAppTheme } from "../theme/ThemeContext";
import { parseAndValidateDeepLink } from "./deepLinks";
import { simulateIncomingNewOrder } from "./notificationManager";
import { useNotificationStore } from "./notificationStore";

declare const __DEV__: boolean | undefined;

/** The floating test button belongs to development builds only, never to a seller's phone. */
export function showDevHarness(isDev: boolean | undefined): boolean {
  return isDev === true;
}

const isDevBuild = typeof __DEV__ !== "undefined" ? __DEV__ : undefined;

export function NotificationHarnessModal({ isDev = isDevBuild }: { isDev?: boolean | undefined } = {}): React.JSX.Element | null {
  const [isOpen, setIsOpen] = useState(false);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const clearAll = useNotificationStore((s) => s.clearAll);
  const { colors } = useAppTheme();

  if (!showDevHarness(isDev)) {
    return null;
  }

  const handleSimulateForegroundOrder = async () => {
    await simulateIncomingNewOrder({
      id: "ord_1",
      orderNumber: "1001",
      customerName: "Amina Mwangi",
      total: 4200,
    });
    setIsOpen(false);
  };

  const handleSimulateAcceptAction = () => {
    const parsed = parseAndValidateDeepLink("seller://orders/ord_1?action=accept");
    setIsOpen(false);
    if (parsed.valid && parsed.targetRoute) {
      router.push(parsed.targetRoute as unknown as Parameters<typeof router.push>[0]);
    }
  };

  const handleSimulateInvalidOrder = () => {
    const parsed = parseAndValidateDeepLink("seller://orders/invalid_deleted_order_999");
    setIsOpen(false);
    if (parsed.valid && parsed.targetRoute) {
      router.push(parsed.targetRoute as unknown as Parameters<typeof router.push>[0]);
    }
  };

  const handleSimulateColdStartWithAction = () => {
    // Pretend the app was just opened from a notification: auth is not ready yet.
    useAuthStore.setState({ isHydrated: false, pendingDeepLink: "seller://orders/ord_2?action=accept" });
    setIsOpen(false);

    // Auth finishes a moment later and the waiting link is opened.
    setTimeout(() => {
      useAuthStore.getState().setHydrated("vdr_primary_store");
      useAuthStore.getState().resolvePendingDeepLink((route) => {
        router.push(route as unknown as Parameters<typeof router.push>[0]);
      });
    }, 200);
  };

  return (
    <>
      <Pressable
        onPress={() => setIsOpen(true)}
        style={[styles.trigger, { backgroundColor: colors.bgRaised, borderColor: colors.borderStrong }]}
        accessibilityRole="button"
        accessibilityLabel="Notification tests, development only"
      >
        <Ionicons name="flask-outline" size={14} color={colors.gold} />
        <Text style={[styles.triggerText, { color: colors.textPrimary }]}>DEV</Text>
        {unreadCount > 0 ? (
          <View style={[styles.count, { backgroundColor: colors.critical }]}>
            <Text style={[styles.countText, { color: colors.textInverse }]}>{unreadCount}</Text>
          </View>
        ) : null}
      </Pressable>

      <Modal visible={isOpen} animationType="slide" transparent onRequestClose={() => setIsOpen(false)}>
        <View style={[styles.backdrop, { backgroundColor: colors.bgOverlay }]}>
          <View style={[styles.sheet, { backgroundColor: colors.bgSurface, borderColor: colors.borderSubtle }]}>
            <View style={styles.headerRow}>
              <View style={styles.headerText}>
                <Text style={[styles.eyebrow, { color: colors.gold }]}>DEVELOPMENT ONLY</Text>
                <Text style={[styles.title, { color: colors.textPrimary }]}>Notification tests</Text>
              </View>
              <Pressable
                onPress={() => setIsOpen(false)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Close"
                style={[styles.closeBtn, { backgroundColor: colors.bgRaised }]}
              >
                <Ionicons name="close" size={18} color={colors.textPrimary} />
              </Pressable>
            </View>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Sample alerts and links for checking how the app reacts. Not shown in builds for sellers.
            </Text>

            <View style={styles.buttons}>
              <Button title="Show a new-order alert" variant="gold" onPress={handleSimulateForegroundOrder} />
              <Button title="Open an order from its Accept button" variant="secondary" onPress={handleSimulateAcceptAction} />
              <Button title="Open a link to a deleted order" variant="outline" onPress={handleSimulateInvalidOrder} />
              <Button title="Open a link while the app is starting" variant="outline" onPress={handleSimulateColdStartWithAction} />
              <Button title="Clear all alerts" variant="danger" onPress={clearAll} />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    position: "absolute",
    bottom: 120,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: tokens.radii.full,
    borderWidth: 1,
    zIndex: 9999,
  },
  triggerText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11,
    letterSpacing: 1,
  },
  count: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  countText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 10,
  },
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    padding: 22,
    paddingBottom: 34,
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerText: {
    gap: 2,
  },
  eyebrow: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  title: {
    fontFamily: fontFamilies.display,
    fontSize: 22,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: tokens.radii.full,
    alignItems: "center",
    justifyContent: "center",
  },
  subtitle: {
    fontFamily: fontFamilies.body,
    fontSize: 13,
    lineHeight: 19,
  },
  buttons: {
    gap: 10,
    marginTop: 4,
  },
});
