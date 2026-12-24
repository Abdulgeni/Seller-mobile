import React from "react";
import { Tabs } from "expo-router";
import { fontFamilies, t } from "@repo/ui";
import { LuxuryFloatingDock } from "../../features/navigation/LuxuryFloatingDock";
import { useAppTheme } from "../../features/theme/ThemeContext";

export default function TabsLayout(): React.JSX.Element {
  const { colors } = useAppTheme();

  // Headers follow the seller's day/night setting and use the brand serif.
  const themedHeader = {
    headerShown: true,
    headerStyle: { backgroundColor: colors.bgCanvas },
    headerShadowVisible: false,
    headerTintColor: colors.textPrimary,
    headerTitleStyle: { fontFamily: fontFamilies.display, fontSize: 20 },
  } as const;

  return (
    <Tabs
      tabBar={(props) => <LuxuryFloatingDock {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bgCanvas },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("nav.dashboard"),
          headerShown: false,
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: t("nav.orders"),
          headerShown: false,
        }}
      />
      <Tabs.Screen
        name="products"
        options={{
          title: t("nav.products"),
          headerShown: false,
        }}
      />
      <Tabs.Screen
        name="ops"
        options={{
          title: t("nav.ops"),
          ...themedHeader,
        }}
      />
    </Tabs>
  );
}
