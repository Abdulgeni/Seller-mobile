import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { generateSeedDashboardMetrics, generateSeedProducts, queryKeys } from "@repo/api";
import { UiSchemeProvider } from "@repo/ui";
import PayoutsScreen from "../app/payouts/index";
import EditProductScreen from "../app/products/[id]";
import { planProductEdit } from "../features/products/productEdit";

// The route reads its id from the URL; in this test setup expo-router and react-native share
// one stub module, so the mock extends it.
const route = vi.hoisted(() => ({ id: "" as string | undefined }));
vi.mock("expo-router", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  Image: () => null,
  Switch: () => null,
  useLocalSearchParams: () => ({ id: route.id }),
  router: { push: () => {}, back: () => {} },
}));

// The biometric store decides whether payouts show; each render picks locked or unlocked.
const gate = vi.hoisted(() => ({ isAuthenticated: false }));
vi.mock("../features/security/biometricAuth", () => ({
  useBiometricSecurityStore: <T,>(select: (s: Record<string, unknown>) => T): T =>
    select({
      isAuthenticated: gate.isAuthenticated,
      authenticate: async () => true,
      lock: () => {},
      handleAppStateChange: () => {},
    }),
}));

// Zustand stores report their initial state during server rendering, so the theme hook is
// mocked to hand out the real tokens for each palette.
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

const render = (node: React.ReactNode, client = new QueryClient()) =>
  renderToString(<QueryClientProvider client={client}>{node}</QueryClientProvider>);

describe("Product detail and payouts (phase 8)", () => {
  it("saves the stock switch as well as the price", () => {
    const saved = { price: 24500, inStock: true };
    expect(planProductEdit(saved, "24500", true)).toEqual({ invalidPrice: false, unchanged: true });
    expect(planProductEdit(saved, "24,500", false)).toEqual({ invalidPrice: false, unchanged: false, inStock: false });
    expect(planProductEdit(saved, "26,000", true)).toEqual({ invalidPrice: false, unchanged: false, price: 26000 });
    expect(planProductEdit(saved, "26000", false)).toEqual({
      invalidPrice: false,
      unchanged: false,
      price: 26000,
      inStock: false,
    });
    expect(planProductEdit(saved, "0", true)).toEqual({ invalidPrice: true, unchanged: false });
  });

  it("renders every curated product page in day and night", () => {
    const products = generateSeedProducts(14);
    for (const mode of ["light", "dark"] as const) {
      theme.current = mode;
      for (const product of products) {
        route.id = product.id;
        const client = new QueryClient();
        client.setQueryData(queryKeys.products.detail(product.id), product);
        expect(
          () => render(<UiSchemeProvider scheme={mode}><EditProductScreen /></UiSchemeProvider>, client),
          `${mode} ${product.id}`,
        ).not.toThrow();
        client.clear();
      }
    }
    theme.current = "light";
    for (const id of ["prod_unknown", undefined]) {
      route.id = id;
      expect(() => render(<EditProductScreen />)).not.toThrow();
    }
  });

  it("renders payouts locked and unlocked, loaded and loading, in day and night", () => {
    for (const mode of ["light", "dark"] as const) {
      theme.current = mode;
      for (const unlocked of [false, true]) {
        gate.isAuthenticated = unlocked;
        for (const loaded of [false, true]) {
          const client = new QueryClient();
          if (loaded) client.setQueryData(queryKeys.dashboard.kpis(), generateSeedDashboardMetrics());
          expect(
            () => render(<UiSchemeProvider scheme={mode}><PayoutsScreen /></UiSchemeProvider>, client),
            `${mode} unlocked=${unlocked} loaded=${loaded}`,
          ).not.toThrow();
          client.clear();
        }
      }
    }
    theme.current = "light";
    gate.isAuthenticated = false;
  });

  it("does not invent a balance, account or settlement history", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const source = fs.readFileSync(path.resolve(__dirname, "../app/payouts/index.tsx"), "utf8");
    expect(source).not.toMatch(/189,400/);
    expect(source).not.toMatch(/\+251 911/);
    expect(source).not.toMatch(/BATCH-2026/);
    // The payout request is not wired to an API, so it must stay visibly disabled.
    expect(source).toMatch(/<Button title="Request payout" variant="gold" disabled /);
    expect(source).toMatch(/pendingPayoutAmount/);
  });
});
