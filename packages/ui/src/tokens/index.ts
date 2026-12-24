// Halal Market design tokens: "Tibeb" direction, Emerald & Gold.
// Night = deep emerald canvas, warm ivory text, antique gold for money and the one primary action.
// Day ("Ivory") = warm ivory canvas, deep emerald ink, darker gold that keeps 4.5:1 contrast for text.

export const colorTokens = {
  light: {
    // Backgrounds & Canvas
    bgCanvas: "#F6F1E7",
    bgSurface: "#FFFDF8",
    bgRaised: "#EFE8DA",
    bgOverlay: "rgba(6, 26, 20, 0.45)",

    // Hairlines & Borders
    borderSubtle: "#E6DDCB",
    borderStrong: "#CFC3AA",
    borderFocus: "#0F6B4E",

    // Typography
    textPrimary: "#16231D",
    textSecondary: "#5E5B50",
    textTertiary: "#6F6A5B",
    textInverse: "#FFFDF8",

    // Brand Accent: emerald, for live / in-stock / positive states
    accent: "#0F6B4E",
    accentHover: "#0B5A41",
    accentSubtle: "#E3EFE8",

    // Antique Gold: money, highlights and the primary action
    gold: "#8A6424",
    goldSubtle: "#F3E9D2",

    // Status Signals
    positive: "#0F6B4E",
    positiveSubtle: "#E3EFE8",
    warning: "#8C5A14",
    warningSubtle: "#FBF1DE",
    critical: "#B3261E",
    criticalSubtle: "#FBEAE7",

    // Backward-Compatible Aliases for Phase 1 components
    background: "#F6F1E7",
    surface: "#FFFDF8",
    surfaceSubtle: "#EFE8DA",
    contentPrimary: "#16231D",
    contentSecondary: "#5E5B50",
    contentMuted: "#6F6A5B",
    border: "#E6DDCB",
    borderFocusAlias: "#0F6B4E",
    primary: "#0F6B4E",
    primaryForeground: "#FFFDF8",
    success: "#0F6B4E",
    successForeground: "#FFFDF8",
    danger: "#B3261E",
    dangerForeground: "#FFFDF8",
    warningForeground: "#FFFDF8",

    // Order status badges
    badgeNewBg: "#F3E9D2",
    badgeNewText: "#7F5B1E",
    badgeAcceptedBg: "#E3EFE8",
    badgeAcceptedText: "#0B5A41",
    badgePackedBg: "#EFE8DA",
    badgePackedText: "#4A473E",
    badgeShippedBg: "#E4ECF5",
    badgeShippedText: "#24476E",
    badgeDeliveredBg: "#E3EFE8",
    badgeDeliveredText: "#0B5A41",
    badgeCancelledBg: "#FBEAE7",
    badgeCancelledText: "#9A2A22",
  },
  dark: {
    // Backgrounds & Canvas
    bgCanvas: "#061A14",
    bgSurface: "#0B2A21",
    bgRaised: "#113528",
    bgOverlay: "rgba(2, 12, 9, 0.78)",

    // Hairlines & Borders
    borderSubtle: "rgba(243, 235, 221, 0.08)",
    borderStrong: "rgba(243, 235, 221, 0.16)",
    borderFocus: "#D4AF6A",

    // Typography
    textPrimary: "#F3EBDD",
    textSecondary: "#B9B19F",
    textTertiary: "#938E7C",
    textInverse: "#061A14",

    // Brand Accent: emerald, for live / in-stock / positive states
    accent: "#3FBF8F",
    accentHover: "#2FA57A",
    accentSubtle: "rgba(63, 191, 143, 0.12)",

    // Antique Gold: money, highlights and the primary action
    gold: "#D4AF6A",
    goldSubtle: "rgba(212, 175, 106, 0.14)",

    // Status Signals
    positive: "#3FBF8F",
    positiveSubtle: "rgba(63, 191, 143, 0.12)",
    warning: "#E0A84F",
    warningSubtle: "rgba(224, 168, 79, 0.14)",
    critical: "#F08A80",
    criticalSubtle: "rgba(240, 138, 128, 0.14)",

    // Backward-Compatible Aliases for Phase 1 components
    background: "#061A14",
    surface: "#0B2A21",
    surfaceSubtle: "#113528",
    contentPrimary: "#F3EBDD",
    contentSecondary: "#B9B19F",
    contentMuted: "#938E7C",
    border: "rgba(243, 235, 221, 0.08)",
    borderFocusAlias: "#D4AF6A",
    primary: "#3FBF8F",
    primaryForeground: "#061A14",
    success: "#3FBF8F",
    successForeground: "#061A14",
    danger: "#F08A80",
    dangerForeground: "#061A14",
    warningForeground: "#061A14",

    // Order status badges
    badgeNewBg: "rgba(212, 175, 106, 0.18)",
    badgeNewText: "#E9CC92",
    badgeAcceptedBg: "rgba(63, 191, 143, 0.14)",
    badgeAcceptedText: "#7FE0B8",
    badgePackedBg: "rgba(243, 235, 221, 0.09)",
    badgePackedText: "#DCD3C1",
    badgeShippedBg: "rgba(120, 170, 220, 0.14)",
    badgeShippedText: "#AFCDEB",
    badgeDeliveredBg: "rgba(63, 191, 143, 0.14)",
    badgeDeliveredText: "#7FE0B8",
    badgeCancelledBg: "rgba(240, 138, 128, 0.14)",
    badgeCancelledText: "#F2A59D",
  },
} as const;

export const spacingTokens = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
} as const;

export const radiiTokens = {
  none: 0,
  sm: 6,      // Inner photo tiles, variant chips, toast notifications
  md: 10,     // Primary & secondary buttons, text input fields
  lg: 16,     // Standard cards, swipeable rows
  xl: 20,     // Hero containers
  sheet: 24,  // Bottom sheets
  full: 9999, // Status pills, round icon buttons
} as const;

// Font family names as registered by useBrandFonts() in apps/mobile/src/features/theme/fonts.ts.
// Each weight is its own family, so styles pick a family instead of setting fontWeight
// (Android does not synthesise weights for custom fonts reliably).
export const fontFamilies = {
  displayRegular: "Fraunces_400Regular",
  display: "Fraunces_500Medium",
  displayStrong: "Fraunces_600SemiBold",
  body: "Manrope_400Regular",
  bodyMedium: "Manrope_500Medium",
  bodySemiBold: "Manrope_600SemiBold",
  bodyBold: "Manrope_700Bold",
} as const;

// Fraunces (serif) for display text and money; Manrope for interface text.
export const typeScale = {
  displayHero: { fontFamily: fontFamilies.display, fontSize: 34, lineHeight: 40, letterSpacing: -1.0 },
  displayLg:   { fontFamily: fontFamilies.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 },
  displayMd:   { fontFamily: fontFamilies.display, fontSize: 22, lineHeight: 28, letterSpacing: -0.4 },
  headline:    { fontFamily: fontFamilies.display, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
  title:       { fontFamily: fontFamilies.bodySemiBold, fontSize: 16, lineHeight: 22, letterSpacing: -0.1 },
  bodyLg:      { fontFamily: fontFamilies.body, fontSize: 15, lineHeight: 22, letterSpacing: 0.0 },
  bodyMd:      { fontFamily: fontFamilies.body, fontSize: 14, lineHeight: 20, letterSpacing: 0.0 },
  bodySm:      { fontFamily: fontFamilies.body, fontSize: 13, lineHeight: 18, letterSpacing: 0.0 },
  caption:     { fontFamily: fontFamilies.bodyMedium, fontSize: 12, lineHeight: 16, letterSpacing: 0.1 },
  micro:       { fontFamily: fontFamilies.bodyBold, fontSize: 10, lineHeight: 14, letterSpacing: 1.2, textTransform: "uppercase" as const },
  numericLg:   { fontFamily: fontFamilies.display, fontSize: 24, lineHeight: 30, letterSpacing: -0.5, fontVariant: ["tabular-nums" as const] },
  numericMd:   { fontFamily: fontFamilies.display, fontSize: 16, lineHeight: 22, letterSpacing: -0.2, fontVariant: ["tabular-nums" as const] },
  numericSm:   { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, lineHeight: 18, letterSpacing: 0.0, fontVariant: ["tabular-nums" as const] },
} as const;

export const motionTokens = {
  durations: {
    instant: 120,
    quick: 200,
    base: 320,
    dramatic: 480,
  },
  springs: {
    physical: { damping: 28, stiffness: 220, mass: 1 },
    press: { damping: 24, stiffness: 300, mass: 0.8 },
    pop: { damping: 20, stiffness: 260, mass: 0.9 },
  },
} as const;

export const elevationTokens = {
  light: {
    card: {
      shadowColor: "#2A1F0A",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 10,
      elevation: 2,
    },
    raised: {
      shadowColor: "#2A1F0A",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.08,
      shadowRadius: 24,
      elevation: 4,
    },
    modal: {
      shadowColor: "#2A1F0A",
      shadowOffset: { width: 0, height: 18 },
      shadowOpacity: 0.14,
      shadowRadius: 36,
      elevation: 8,
    },
  },
  dark: {
    card: {
      shadowColor: "transparent",
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
      borderWidth: 0.5,
      borderColor: "rgba(243, 235, 221, 0.10)",
    },
    raised: {
      shadowColor: "transparent",
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
      borderWidth: 1,
      borderColor: "rgba(212, 175, 106, 0.28)",
    },
    modal: {
      shadowColor: "transparent",
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
      borderWidth: 1,
      borderColor: "rgba(212, 175, 106, 0.36)",
    },
  },
} as const;

export const tokens = {
  colors: colorTokens,
  spacing: spacingTokens,
  radii: radiiTokens,
  typography: typeScale,
  fonts: fontFamilies,
  motion: motionTokens,
  elevation: elevationTokens,
  touchTarget: {
    minHeight: 44,
    minWidth: 44,
  },
} as const;

export type ThemeColors = typeof tokens.colors.light;
export type ColorTokens = typeof colorTokens;
export type SpacingTokens = typeof spacingTokens;
export type RadiiTokens = typeof radiiTokens;
export type TypeScale = typeof typeScale;
export type FontFamilies = typeof fontFamilies;
export type MotionTokens = typeof motionTokens;
