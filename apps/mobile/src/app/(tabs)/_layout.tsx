import React from "react";
import { Tabs } from "expo-router";
import { t } from "@repo/ui";
import { LuxuryFloatingDock } from "../../features/navigation/LuxuryFloatingDock";
import { useAppTheme } from "../../features/theme/ThemeContext";

export default function TabsLayout(): React.JSX.Element {
  const { colors } = useAppTheme();

  // Every tab draws its own large Fraunces title, so the navigator's header stays hidden.
  return (
    <Tabs
      tabBar={(props) => <LuxuryFloatingDock {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bgCanvas },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t("nav.dashboard") }} />
      <Tabs.Screen name="orders" options={{ title: t("nav.orders") }} />
      <Tabs.Screen name="products" options={{ title: t("nav.products") }} />
      <Tabs.Screen name="ops" options={{ title: t("nav.ops") }} />
    </Tabs>
  );
}
