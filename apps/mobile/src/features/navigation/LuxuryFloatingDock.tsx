import React, { useState } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontFamilies, hapticFeedback, tokens } from "@repo/ui";
import { useNotificationStore } from "../notifications/notificationStore";
import { StorefrontPreviewModal } from "../storefront/StorefrontPreviewModal";
import { useAppTheme } from "../theme/ThemeContext";
import { LuxuryQuickActionModal } from "./LuxuryQuickActionModal";

export type LuxuryFloatingDockProps = NonNullable<
  React.ComponentProps<typeof Tabs>["tabBar"]
> extends (props: infer P) => unknown
  ? P
  : never;

type TabRoute = LuxuryFloatingDockProps["state"]["routes"][number];

interface TabItemConfig {
  name: string;
  label: string;
  activeIcon: keyof typeof Ionicons.glyphMap;
  inactiveIcon: keyof typeof Ionicons.glyphMap;
}

const TAB_CONFIGS: Record<string, TabItemConfig> = {
  index: {
    name: "index",
    label: "Market",
    activeIcon: "grid",
    inactiveIcon: "grid-outline",
  },
  orders: {
    name: "orders",
    label: "Orders",
    activeIcon: "receipt",
    inactiveIcon: "receipt-outline",
  },
  products: {
    name: "products",
    label: "Catalogue",
    activeIcon: "sparkles",
    inactiveIcon: "sparkles-outline",
  },
  ops: {
    name: "ops",
    label: "Vault & Ops",
    activeIcon: "shield-checkmark",
    inactiveIcon: "shield-checkmark-outline",
  },
};

// Colours for the dock in each palette. Gold marks the active tab and the centre action;
// every text and icon colour here keeps at least 4.5:1 against the capsule.
export interface DockPalette {
  capsule: string;
  border: string;
  active: string;
  inactive: string;
  activePill: string;
  centerFill: string;
  centerRing: string;
  centerGlyph: string;
  badgeFill: string;
  badgeText: string;
  shadow: string;
}

export function dockPalette(isDark: boolean): DockPalette {
  if (isDark) {
    const c = tokens.colors.dark;
    return {
      capsule: "rgba(11, 42, 33, 0.97)",
      border: "rgba(212, 175, 106, 0.30)",
      active: c.gold,
      inactive: c.textSecondary,
      activePill: "rgba(212, 175, 106, 0.10)",
      centerFill: c.gold,
      centerRing: "rgba(212, 175, 106, 0.35)",
      centerGlyph: c.textInverse,
      badgeFill: c.critical,
      badgeText: c.textInverse,
      shadow: "#000000",
    };
  }
  const c = tokens.colors.light;
  return {
    capsule: "rgba(255, 253, 248, 0.97)",
    border: "rgba(142, 106, 40, 0.26)",
    active: c.gold,
    inactive: c.textSecondary,
    activePill: "rgba(142, 106, 40, 0.09)",
    centerFill: c.gold,
    centerRing: "rgba(142, 106, 40, 0.28)",
    centerGlyph: c.textInverse,
    badgeFill: c.critical,
    badgeText: c.textInverse,
    shadow: "#2A1F0A",
  };
}

export function LuxuryFloatingDock(props: LuxuryFloatingDockProps): React.JSX.Element {
  const { state, navigateToTab, emitter, insets: propInsets } = props;
  const safeAreaInsets = useSafeAreaInsets();
  const { isDark } = useAppTheme();
  const palette = dockPalette(isDark);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const [quickActionVisible, setQuickActionVisible] = useState(false);
  const [storefrontVisible, setStorefrontVisible] = useState(false);

  const activeIndex = state.index;

  const handleTabPress = (routeKey: string, routeName: string, isFocused: boolean) => {
    let isPrevented = false;
    if (emitter) {
      const result = emitter.emit({
        type: "tabPress",
        target: routeKey,
        canPreventDefault: true,
        data: undefined,
      });
      if (result?.defaultPrevented) {
        isPrevented = true;
      }
    }

    if (!isFocused && !isPrevented) {
      hapticFeedback.selection();
      if (navigateToTab) {
        navigateToTab(routeKey);
      } else {
        if (routeName === "orders") {
          router.push("/orders");
        } else if (routeName === "products") {
          router.push("/products");
        } else if (routeName === "ops") {
          router.push("/ops");
        } else {
          router.push("/");
        }
      }
    }
  };

  const handleCenterActionPress = () => {
    hapticFeedback.buttonPress();
    setQuickActionVisible(true);
  };

  // Two tabs either side of the centre action
  const leftRoutes = state.routes.slice(0, 2);
  const rightRoutes = state.routes.slice(2, 4);

  const renderTab = (route: TabRoute, routeIndex: number) => {
    const isFocused = activeIndex === routeIndex;
    const config = TAB_CONFIGS[route.name] ?? {
      name: route.name,
      label: route.name,
      activeIcon: "ellipse",
      inactiveIcon: "ellipse-outline",
    };

    const isOrdersTab = route.name === "orders";
    const showBadge = isOrdersTab && unreadCount > 0;
    const tint = isFocused ? palette.active : palette.inactive;

    return (
      <TouchableOpacity
        key={route.key}
        accessibilityRole="button"
        accessibilityState={isFocused ? { selected: true } : {}}
        accessibilityLabel={showBadge ? `${config.label}, ${unreadCount} new` : config.label}
        testID={`tab-${route.name}`}
        onPress={() => handleTabPress(route.key, route.name, isFocused)}
        activeOpacity={0.7}
        style={[styles.tabButton, { backgroundColor: isFocused ? palette.activePill : "transparent" }]}
      >
        <View style={styles.iconContainer}>
          <Ionicons
            name={isFocused ? config.activeIcon : config.inactiveIcon}
            size={21}
            color={tint}
          />
          {showBadge && (
            <View style={[styles.badge, { backgroundColor: palette.badgeFill, borderColor: palette.capsule }]}>
              <Text style={[styles.badgeText, { color: palette.badgeText }]}>
                {unreadCount > 99 ? "99+" : unreadCount}
              </Text>
            </View>
          )}
        </View>

        <Text
          style={[styles.tabLabel, isFocused ? styles.tabLabelActive : styles.tabLabelInactive, { color: tint }]}
          numberOfLines={1}
        >
          {config.label}
        </Text>
      </TouchableOpacity>
    );
  };

  const bottomInset = propInsets?.bottom ?? safeAreaInsets.bottom;
  const dockBottomMargin = Math.max(bottomInset, 12);

  return (
    <>
      <View
        pointerEvents="box-none"
        style={[
          styles.outerContainer,
          { paddingBottom: dockBottomMargin },
        ]}
      >
        <View
          style={[
            styles.dockCapsule,
            { backgroundColor: palette.capsule, borderColor: palette.border, shadowColor: palette.shadow },
          ]}
        >
          {/* Left tabs (Market & Orders) */}
          <View style={styles.tabsHalf}>
            {leftRoutes.map((route: TabRoute, idx: number) => renderTab(route, idx))}
          </View>

          {/* Gold centre action */}
          <View style={styles.centerButtonAnchor}>
            <View style={[styles.centerRing, { borderColor: palette.centerRing }]}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Halal Market Quick Action Center"
                testID="luxury-dock-center-action"
                onPress={handleCenterActionPress}
                activeOpacity={0.85}
                style={[styles.centerButton, { backgroundColor: palette.centerFill }]}
              >
                <Text style={[styles.centerButtonGlyph, { color: palette.centerGlyph }]}>{"\u06DE"}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Right tabs (Catalogue & Ops) */}
          <View style={styles.tabsHalf}>
            {rightRoutes.map((route: TabRoute, idx: number) => renderTab(route, idx + 2))}
          </View>
        </View>
      </View>

      {/* Quick Action Hub */}
      <LuxuryQuickActionModal
        visible={quickActionVisible}
        onClose={() => setQuickActionVisible(false)}
        onOpenStorefront={() => setStorefrontVisible(true)}
      />

      {/* Customer Storefront Live Preview */}
      <StorefrontPreviewModal
        visible={storefrontVisible}
        onClose={() => setStorefrontVisible(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  dockCapsule: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    maxWidth: 440,
    height: 68,
    borderRadius: 34,
    borderWidth: 1,
    paddingHorizontal: 6,
    ...(Platform?.select
      ? Platform.select({
          ios: {
            shadowOffset: { width: 0, height: 14 },
            shadowOpacity: 0.28,
            shadowRadius: 22,
          },
          android: {
            elevation: 14,
          },
          default: {},
        })
      : {}),
  },
  tabsHalf: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  tabButton: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
    minWidth: 60,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 20,
  },
  iconContainer: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
    height: 23,
  },
  tabLabel: {
    fontSize: 10.5,
    marginTop: 3,
    letterSpacing: 0.2,
  },
  tabLabelActive: {
    fontFamily: fontFamilies.bodyBold,
  },
  tabLabelInactive: {
    fontFamily: fontFamilies.bodySemiBold,
  },
  badge: {
    position: "absolute",
    top: -5,
    right: -11,
    borderRadius: 9,
    borderWidth: 2,
    paddingHorizontal: 4,
    minWidth: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 9,
    lineHeight: 12,
  },
  centerButtonAnchor: {
    alignItems: "center",
    justifyContent: "center",
    width: 64,
    height: 68,
  },
  centerRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  centerButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  centerButtonGlyph: {
    fontSize: 24,
    lineHeight: 28,
    textAlign: "center",
  },
});
