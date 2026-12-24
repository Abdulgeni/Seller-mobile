import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { generateSeedOrders, generateSeedProducts, queryKeys } from "@repo/api";
import { colorTokens, UiSchemeProvider } from "@repo/ui";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { searchCommands, resultCount } from "../features/command/commandResults";
import { CommandPaletteModal } from "../features/command/CommandPaletteModal";
import { LuxuryQuickActionModal, QUICK_ACTIONS } from "../features/navigation/LuxuryQuickActionModal";
import { NotificationHarnessModal, showDevHarness } from "../features/notifications/NotificationHarnessModal";
import { ONBOARDING_STEPS, OnboardingModal } from "../features/onboarding/OnboardingModal";
import { appearanceNote, SettingsModal } from "../features/settings/SettingsModal";

// expo-router and react-native share one stub module in this setup, so the mock extends it.
vi.mock("expo-router", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  Switch: () => null,
  router: { push: () => {}, back: () => {} },
}));

// Zustand stores report their initial state during server rendering, so the stores that open
// these sheets are replaced by plain objects the test can switch.
const ui = vi.hoisted(() => {
  const noop = () => {};
  return {
    settings: {
      appearanceMode: "system" as "system" | "light" | "dark",
      hapticsEnabled: true,
      hasCompletedOnboarding: false,
      isSettingsOpen: false,
      isOnboardingOpen: false,
      setAppearanceMode: noop,
      setHaptics: noop,
      completeOnboarding: noop,
      openSettings: noop,
      closeSettings: noop,
      openOnboarding: noop,
      closeOnboarding: noop,
    },
    palette: { isOpen: false, open: noop, close: noop, toggle: noop },
    hook: <S extends object>(state: S) =>
      Object.assign(<T,>(select?: (s: S) => T) => (select ? select(state) : state), { getState: () => state }),
  };
});
vi.mock("../features/settings/settingsStore", () => ({ useSettingsStore: ui.hook(ui.settings) }));
vi.mock("../features/command/commandStore", () => ({ useCommandPaletteStore: ui.hook(ui.palette) }));

// The theme hook is mocked to hand out the real tokens for each palette.
const theme = vi.hoisted(() => ({ current: "light" as "light" | "dark" }));
vi.mock("../features/theme/ThemeContext", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../features/theme/ThemeContext")>();
  const ui = await import("@repo/ui");
  return {
    ...actual,
    useAppTheme: () => ({
      theme: theme.current,
      isDark: theme.current === "dark",
      appearanceMode: theme.current,
      colors: ui.colorTokens[theme.current],
      tokens: ui.tokens,
      setAppearanceMode: () => {},
      toggleTheme: () => {},
    }),
  };
});

// --- WCAG contrast, with alpha colours composited onto what sits beneath them ---
type RGBA = [number, number, number, number];
function parse(color: string): RGBA {
  const hex = /^#([0-9a-f]{6})$/i.exec(color);
  if (hex?.[1]) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const rgba = /^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)$/i.exec(color);
  if (rgba) return [Number(rgba[1]), Number(rgba[2]), Number(rgba[3]), rgba[4] === undefined ? 1 : Number(rgba[4])];
  throw new Error("unparsed colour: " + color);
}
function over(top: string, below: string): RGBA {
  const [r, g, b, a] = parse(top);
  const [r2, g2, b2] = parse(below);
  return [r * a + r2 * (1 - a), g * a + g2 * (1 - a), b * a + b2 * (1 - a), 1];
}
function luminance([r, g, b]: RGBA): number {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrast(text: string, background: string, base: string): number {
  const bg = over(background, base);
  const fg = over(text, `rgb(${Math.round(bg[0])}, ${Math.round(bg[1])}, ${Math.round(bg[2])})`);
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const source = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const MODALS = [
  "../features/settings/SettingsModal.tsx",
  "../features/onboarding/OnboardingModal.tsx",
  "../features/command/CommandPaletteModal.tsx",
  "../features/notifications/NotificationHarnessModal.tsx",
  "../features/navigation/LuxuryQuickActionModal.tsx",
];

const render = (node: React.ReactNode, mode: "light" | "dark", client = new QueryClient()) => {
  theme.current = mode;
  return renderToString(
    <QueryClientProvider client={client}>
      <UiSchemeProvider scheme={mode}>{node}</UiSchemeProvider>
    </QueryClientProvider>,
  );
};

const ACTIONS = [
  { id: "a1", title: "Add a product", subtitle: "Photos, price", keywords: "new create" },
  { id: "a2", title: "Settings", subtitle: "Day and night", keywords: "theme dark" },
];

describe("Settings, tour, search and quick actions (phase 10)", () => {
  it("searches actions, orders and products by every word typed", () => {
    const products = generateSeedProducts(40);
    const orders = generateSeedOrders();
    const blank = searchCommands("  ", ACTIONS, products, orders);
    expect(blank.actions).toHaveLength(2);
    expect(blank.products).toHaveLength(0);
    expect(blank.orders).toHaveLength(0);

    expect(searchCommands("THEME", ACTIONS, products, orders).actions.map((a) => a.id)).toEqual(["a2"]);

    const order = orders[0]!;
    const byNumber = searchCommands(order.orderNumber.toLowerCase(), ACTIONS, products, orders);
    expect(byNumber.orders.map((o) => o.id)).toContain(order.id);
    const byName = searchCommands(`#${order.customer.name}`, ACTIONS, products, orders);
    expect(byName.orders.map((o) => o.id)).toContain(order.id);

    const product = products[0]!;
    const words = product.title.split(" ");
    const reversed = [...words].reverse().join("  ");
    expect(searchCommands(reversed, ACTIONS, products, orders).products.map((p) => p.id)).toContain(product.id);

    const many = searchCommands(product.category, ACTIONS, products, orders);
    expect(many.products.length).toBeLessThanOrEqual(6);
    expect(resultCount(searchCommands("zzzz-nothing", ACTIONS, products, orders))).toBe(0);
  });

  it("keeps the notification test button out of builds for sellers", () => {
    expect(showDevHarness(undefined)).toBe(false);
    expect(showDevHarness(false)).toBe(false);
    expect(showDevHarness(true)).toBe(true);
    expect(render(<NotificationHarnessModal isDev={false} />, "light")).toBe("");
    for (const mode of ["light", "dark"] as const) {
      expect(() => render(<NotificationHarnessModal isDev />, mode), mode).not.toThrow();
    }
  });

  it("opens every sheet in day and night", () => {
    const client = new QueryClient();
    client.setQueryData(queryKeys.products.list(), generateSeedProducts(20));
    client.setQueryData(queryKeys.orders.list(), generateSeedOrders());
    for (const mode of ["light", "dark"] as const) {
      for (const appearance of ["system", "light", "dark"] as const) {
        ui.settings.appearanceMode = appearance;
        ui.settings.isSettingsOpen = true;
        expect(() => render(<SettingsModal />, mode, client), `settings ${mode} ${appearance}`).not.toThrow();
      }
      ui.settings.isSettingsOpen = false;

      ui.settings.isOnboardingOpen = true;
      expect(() => render(<OnboardingModal />, mode, client), `tour ${mode}`).not.toThrow();
      ui.settings.isOnboardingOpen = false;

      ui.palette.isOpen = true;
      expect(() => render(<CommandPaletteModal />, mode, client), `search ${mode}`).not.toThrow();
      ui.palette.isOpen = false;

      expect(
        () => render(<LuxuryQuickActionModal visible onClose={() => {}} onOpenStorefront={() => {}} />, mode, client),
        `quick ${mode}`,
      ).not.toThrow();
    }
    theme.current = "light";
  });

  it("says only true things", () => {
    for (const file of MODALS) {
      const text = source(file);
      expect(text, file).not.toMatch(/[\u{1F300}-\u{1FAFF}\u2728\u26A1\u2318\u2611\u2610]/u);
      expect(text, file).not.toMatch(
        /CERTIFIED|PRODUCTION READY|Signature Edition|0\.84|Bole|Telebirr|M-Pesa|CBE Birr|Payment Terminal|5,000|60 FPS|Atelier/i,
      );
    }
    for (const step of ONBOARDING_STEPS) {
      expect(step.points.length).toBeGreaterThan(0);
      expect(step.points.length).toBeLessThanOrEqual(3);
    }
    // The tour no longer shows tick boxes that did nothing.
    expect(source("../features/onboarding/OnboardingModal.tsx")).not.toMatch(/Primed|setCameraPrimed/);
    // Every quick action leads somewhere real; none opens a fixed sample order.
    expect(QUICK_ACTIONS.map((a) => a.id)).toEqual(["add_product", "search", "storefront", "payouts", "settings"]);
    expect(source("../features/navigation/LuxuryQuickActionModal.tsx")).not.toContain("ord_1");
    expect(appearanceNote("system")).toMatch(/phone/);
    expect(appearanceNote("light")).toMatch(/Ivory/);
    expect(appearanceNote("dark")).toMatch(/Emerald/);
  });

  it("keeps small text readable on the new sheets", () => {
    const d = colorTokens.dark;
    // Welcome tour (always Emerald)
    expect(contrast(d.textSecondary, d.bgCanvas, d.bgCanvas)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(d.textPrimary, d.bgSurface, d.bgCanvas)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(d.textSecondary, d.bgRaised, d.bgCanvas)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(d.gold, d.bgCanvas, d.bgCanvas)).toBeGreaterThanOrEqual(4.5);
    for (const mode of ["light", "dark"] as const) {
      const c = colorTokens[mode];
      // Sheet rows, the pressed row, the selected appearance option and section labels
      expect(contrast(c.textSecondary, c.bgSurface, c.bgCanvas), `${mode} row`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.textSecondary, c.bgRaised, c.bgCanvas), `${mode} pressed`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.textInverse, c.gold, c.bgSurface), `${mode} selected`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.textTertiary, c.bgCanvas, c.bgCanvas), `${mode} label`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.gold, c.bgSurface, c.bgCanvas), `${mode} eyebrow`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
