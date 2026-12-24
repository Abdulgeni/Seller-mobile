import React, { useState } from "react";
import {
  ActivityIndicator,
  type DimensionValue,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import { hapticFeedback } from "../haptics";
import { type UiScheme, useUiScheme } from "../theme";
import { colorTokens, fontFamilies, tokens } from "../tokens";

// Every shared component reads the active scheme, so it draws correctly in both
// the Ivory (day) and Emerald (night) palettes. Colour choices live in small pure
// functions (buttonColors, badgeColors) so they can be tested for contrast.

// --- BUTTON ---------------------------------------------------------------
export type ButtonVariant = "primary" | "secondary" | "danger" | "outline" | "gold";

export interface ButtonColors {
  background: string;
  text: string;
  border: string;
}

export function buttonColors(variant: ButtonVariant, scheme: UiScheme, disabled = false): ButtonColors {
  const c = colorTokens[scheme];
  if (disabled) return { background: c.bgRaised, text: c.textTertiary, border: "transparent" };
  switch (variant) {
    case "gold":
      return { background: c.gold, text: c.textInverse, border: "transparent" };
    case "danger":
      return { background: c.critical, text: c.textInverse, border: "transparent" };
    case "secondary":
      return { background: c.bgRaised, text: c.textPrimary, border: "transparent" };
    case "outline":
      return { background: "transparent", text: c.textPrimary, border: c.borderStrong };
    case "primary":
    default:
      return { background: c.accent, text: c.textInverse, border: "transparent" };
  }
}

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
}

const BUTTON_HEIGHT = { sm: 44, md: 48, lg: 54 } as const;
const BUTTON_FONT = { sm: 14, md: 15, lg: 16 } as const;

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "md",
  disabled = false,
  loading = false,
  accessibilityLabel,
}: ButtonProps): React.JSX.Element {
  const scheme = useUiScheme();
  const colors = buttonColors(variant, scheme, disabled);

  const handlePress = () => {
    void hapticFeedback.buttonPress();
    onPress();
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={({ pressed }) => [
        styles.buttonBase,
        {
          backgroundColor: colors.background,
          height: BUTTON_HEIGHT[size],
          minHeight: tokens.touchTarget.minHeight,
          minWidth: tokens.touchTarget.minWidth,
          borderColor: colors.border,
          borderWidth: variant === "outline" && !disabled ? 1 : 0,
          opacity: pressed ? 0.9 : 1,
          transform: [{ scale: pressed ? 0.985 : 1.0 }],
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.text} size="small" />
      ) : (
        <Text style={[styles.buttonText, { color: colors.text, fontSize: BUTTON_FONT[size] }]}>{title}</Text>
      )}
    </Pressable>
  );
}

// --- CARD -----------------------------------------------------------------
export interface CardProps extends ViewProps {
  children: React.ReactNode;
  variant?: "standard" | "raised" | "flat";
}

export function Card({ children, style, variant = "standard", ...props }: CardProps): React.JSX.Element {
  const scheme = useUiScheme();
  const c = colorTokens[scheme];
  const elevationStyle =
    variant === "raised"
      ? tokens.elevation[scheme].raised
      : variant === "flat"
      ? null
      : tokens.elevation[scheme].card;

  return (
    <View
      style={[styles.card, { backgroundColor: c.bgSurface, borderColor: c.borderSubtle }, elevationStyle, style]}
      {...props}
    >
      {children}
    </View>
  );
}

// --- BADGE ----------------------------------------------------------------
export type BadgeVariant =
  | "new"
  | "accepted"
  | "packed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "critical"
  | "warning"
  | "success"
  | "info"
  | "default";

export interface BadgeColors {
  background: string;
  text: string;
  dot: string;
}

export function badgeColors(variant: BadgeVariant, scheme: UiScheme): BadgeColors {
  const c = colorTokens[scheme];
  switch (variant) {
    case "new":
      return { background: c.badgeNewBg, text: c.badgeNewText, dot: c.gold };
    case "accepted":
      return { background: c.badgeAcceptedBg, text: c.badgeAcceptedText, dot: c.accent };
    case "warning":
      return { background: c.warningSubtle, text: c.warning, dot: c.warning };
    case "packed":
      return { background: c.badgePackedBg, text: c.badgePackedText, dot: c.textSecondary };
    case "shipped":
    case "info":
      return { background: c.badgeShippedBg, text: c.badgeShippedText, dot: c.badgeShippedText };
    case "delivered":
    case "success":
      return { background: c.badgeDeliveredBg, text: c.badgeDeliveredText, dot: c.positive };
    case "cancelled":
    case "critical":
      return { background: c.badgeCancelledBg, text: c.badgeCancelledText, dot: c.critical };
    case "default":
    default:
      return { background: c.bgRaised, text: c.textSecondary, dot: c.textTertiary };
  }
}

export interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  size?: "sm" | "md";
}

export function Badge({ label, variant = "default", size = "md" }: BadgeProps): React.JSX.Element {
  const colors = badgeColors(variant, useUiScheme());
  const small = size === "sm";

  return (
    <View
      style={[
        styles.badgeContainer,
        small ? styles.badgeContainerSm : null,
        { backgroundColor: colors.background },
      ]}
    >
      <View style={[styles.badgeDot, { backgroundColor: colors.dot }]} />
      <Text style={[styles.badgeText, small ? styles.badgeTextSm : null, { color: colors.text }]}>{label}</Text>
    </View>
  );
}

// --- INPUT ----------------------------------------------------------------
export interface InputProps extends TextInputProps {
  label?: string | undefined;
  error?: string | undefined;
}

export function Input({ label, error, style, onFocus, onBlur, ...props }: InputProps): React.JSX.Element {
  const c = colorTokens[useUiScheme()];
  const [focused, setFocused] = useState(false);
  const borderColor = error ? c.critical : focused ? c.borderFocus : c.borderStrong;

  return (
    <View style={styles.inputWrapper}>
      {label && <Text style={[styles.inputLabel, { color: c.textSecondary }]}>{label}</Text>}
      <TextInput
        style={[
          styles.inputField,
          {
            backgroundColor: c.bgSurface,
            borderColor,
            borderWidth: focused || error ? 1.5 : 1,
            color: c.textPrimary,
          },
          style,
        ]}
        placeholderTextColor={c.textTertiary}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        {...props}
      />
      {error && <Text style={[styles.inputError, { color: c.critical }]}>{error}</Text>}
    </View>
  );
}

// --- SKELETON -------------------------------------------------------------
export function Skeleton({
  width = "100%",
  height = 20,
  borderRadius = tokens.radii.sm,
}: {
  width?: DimensionValue;
  height?: number;
  borderRadius?: number;
}): React.JSX.Element {
  const c = colorTokens[useUiScheme()];
  return <View style={{ backgroundColor: c.bgRaised, width, height, borderRadius }} />;
}

// --- TIBEB BAND -----------------------------------------------------------
// The brand signature: a woven band of gold diamonds with emerald centres, taken from
// the tibeb borders of the Habesha Kemis in the catalogue. Purely decorative, so it is
// hidden from screen readers. The row clips, so extra diamonds never overflow.
export interface TibebBandProps {
  count?: number;
  style?: StyleProp<ViewStyle>;
}

export function TibebBand({ count = 28, style }: TibebBandProps): React.JSX.Element {
  const c = colorTokens[useUiScheme()];
  return (
    <View
      style={[styles.tibeb, style]}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      <View style={[styles.tibebRule, { backgroundColor: c.gold }]} />
      <View style={styles.tibebRow}>
        {Array.from({ length: count }, (_, i) => (
          <View key={i} style={styles.tibebCell}>
            <View style={[styles.tibebDiamond, { borderColor: c.gold }]} />
            <View style={[styles.tibebDot, { backgroundColor: c.accent }]} />
          </View>
        ))}
      </View>
      <View style={[styles.tibebRule, { backgroundColor: c.gold }]} />
    </View>
  );
}

// --- EMPTY STATE ----------------------------------------------------------
export function EmptyState({
  title,
  description,
  actionTitle,
  onAction,
}: {
  title: string;
  description?: string;
  actionTitle?: string;
  onAction?: () => void;
}): React.JSX.Element {
  const c = colorTokens[useUiScheme()];
  return (
    <View style={styles.emptyContainer}>
      <View style={[styles.emptyEmblem, { borderColor: c.gold, backgroundColor: c.goldSubtle }]}>
        <Text style={[styles.emptyEmblemGlyph, { color: c.gold }]}>{"\u06DE"}</Text>
      </View>
      <Text style={[styles.emptyTitle, { color: c.textPrimary }]}>{title}</Text>
      {description && <Text style={[styles.emptyDescription, { color: c.textSecondary }]}>{description}</Text>}
      {actionTitle && onAction && (
        <View style={styles.emptyActionWrapper}>
          <Button title={actionTitle} onPress={onAction} variant="gold" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  buttonBase: {
    borderRadius: tokens.radii.full,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: tokens.spacing.lg,
  },
  buttonText: {
    fontFamily: fontFamilies.bodyBold,
    letterSpacing: 0.1,
  },
  card: {
    borderRadius: tokens.radii.xl,
    padding: tokens.spacing.md,
    borderWidth: 0.5,
  },
  badgeContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: tokens.radii.full,
    alignSelf: "flex-start",
  },
  badgeContainerSm: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  badgeText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 12,
    letterSpacing: 0.4,
  },
  badgeTextSm: {
    fontSize: 10,
    letterSpacing: 0.8,
  },
  inputWrapper: {
    marginBottom: tokens.spacing.md,
  },
  inputLabel: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13,
    marginBottom: tokens.spacing.xs + 2,
  },
  inputField: {
    height: 50,
    borderRadius: tokens.radii.lg,
    paddingHorizontal: tokens.spacing.md,
    fontFamily: fontFamilies.body,
    fontSize: 15,
  },
  inputError: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12,
    marginTop: tokens.spacing.xs,
  },
  tibeb: {
    width: "100%",
    height: 14,
    justifyContent: "space-between",
    overflow: "hidden",
  },
  tibebRule: {
    height: 1,
    opacity: 0.55,
  },
  tibebRow: {
    flexDirection: "row",
    height: 12,
    overflow: "hidden",
  },
  tibebCell: {
    width: 18,
    height: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  tibebDiamond: {
    position: "absolute",
    width: 8,
    height: 8,
    borderWidth: 1,
    opacity: 0.85,
    transform: [{ rotate: "45deg" }],
  },
  tibebDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  emptyContainer: {
    padding: tokens.spacing.xl,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyEmblem: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: tokens.spacing.md,
  },
  emptyEmblemGlyph: {
    fontSize: 24,
    lineHeight: 30,
  },
  emptyTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 20,
    lineHeight: 26,
    textAlign: "center",
    marginBottom: tokens.spacing.xs,
    letterSpacing: -0.3,
  },
  emptyDescription: {
    fontFamily: fontFamilies.body,
    fontSize: 14,
    textAlign: "center",
    marginBottom: tokens.spacing.lg,
    lineHeight: 20,
  },
  emptyActionWrapper: {
    minWidth: 180,
  },
});

export * from "./SparklineChart";
