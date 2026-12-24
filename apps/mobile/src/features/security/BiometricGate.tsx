import React, { useEffect } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button, fontFamilies } from "@repo/ui";
import { useAppTheme } from "../theme/ThemeContext";
import { useBiometricSecurityStore } from "./biometricAuth";

export interface BiometricGateProps {
  children: React.ReactNode;
  title?: string;
}

export function BiometricGate({
  children,
  title = "Financial details",
}: BiometricGateProps): React.JSX.Element {
  const isAuthenticated = useBiometricSecurityStore((s) => s.isAuthenticated);
  const authenticate = useBiometricSecurityStore((s) => s.authenticate);
  const handleAppStateChange = useBiometricSecurityStore((s) => s.handleAppStateChange);
  const { isDark, colors } = useAppTheme();

  useEffect(() => {
    const subscription = AppState.addEventListener("change", handleAppStateChange);
    return () => subscription.remove();
  }, [handleAppStateChange]);

  if (!isAuthenticated) {
    return (
      <View style={[styles.lockContainer, { backgroundColor: colors.bgCanvas }]}>
        <View
          style={[
            styles.lockCard,
            {
              backgroundColor: colors.bgSurface,
              borderColor: isDark ? "rgba(212, 175, 106, 0.34)" : "rgba(142, 106, 40, 0.26)",
            },
          ]}
        >
          <View style={[styles.emblem, { backgroundColor: colors.goldSubtle, borderColor: colors.gold }]}>
            <Ionicons name="shield-checkmark-outline" size={30} color={colors.gold} />
          </View>
          <Text style={[styles.lockTitle, { color: colors.textPrimary }]} accessibilityRole="header">
            {title}
          </Text>
          <Text style={[styles.lockDesc, { color: colors.textSecondary }]}>
            Confirm it's you with Face ID, fingerprint or your phone passcode. If this phone has none set up, it opens
            for this session. It locks again after five minutes in the background.
          </Text>
          <View style={styles.buttonWrap}>
            <Button title="Unlock" variant="gold" size="lg" onPress={() => void authenticate()} />
          </View>
        </View>
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  lockContainer: {
    flex: 1,
    padding: 20,
    justifyContent: "center",
  },
  lockCard: {
    alignItems: "center",
    borderRadius: 28,
    borderWidth: 1,
    paddingHorizontal: 24,
    paddingVertical: 32,
    gap: 14,
  },
  emblem: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  lockTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 26,
    letterSpacing: -0.4,
    textAlign: "center",
  },
  lockDesc: {
    fontFamily: fontFamilies.body,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  buttonWrap: {
    alignSelf: "stretch",
    marginTop: 6,
  },
});
