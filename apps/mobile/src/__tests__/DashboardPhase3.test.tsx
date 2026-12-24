import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { generateSeedDashboardMetrics, queryKeys } from "@repo/api";
import { UiSchemeProvider } from "@repo/ui";
import DashboardScreen from "../app/(tabs)/index";
import { buildRevenueBars, formatMoney, formatTrend } from "../features/dashboard/dashboardFormat";

// Zustand stores report their initial state during server rendering, so the settings store
// cannot switch the palette here. The theme hook is mocked to hand out the real tokens instead.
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

const WEEK = [
  { date: "2026-10-21", label: "Wed", revenue: 245000 },
  { date: "2026-10-22", label: "Thu", revenue: 289000 },
  { date: "2026-10-23", label: "Fri", revenue: 345000 },
  { date: "2026-10-24", label: "Sat", revenue: 468000 },
  { date: "2026-10-25", label: "Sun", revenue: 395000 },
  { date: "2026-10-26", label: "Mon", revenue: 312000 },
  { date: "2026-10-27", label: "Tue", revenue: 384500 },
];

// Shape-only test data for the insights card.
const INSIGHTS = {
  depletionForecasts: [
    { productId: "p1", title: "Yirgacheffe Grade 1 (1kg)", category: "coffee", currentStock: 6, dailyVelocity: 3, daysUntilStockout: 2, urgency: "critical" as const },
    { productId: "p2", title: "Artisan Shemma Netela Scarf", category: "apparel", currentStock: 14, dailyVelocity: 2, daysUntilStockout: 7, urgency: "warning" as const },
    { productId: "p3", title: "Bifold Cardholder Wallet", category: "leather", currentStock: 40, dailyVelocity: 1, daysUntilStockout: 40, urgency: "healthy" as const },
  ],
  revenueMargin: { grossRevenue: 384500, estimatedFees: 11535, netPayout: 372965, currency: "ETB", marginPercent: 97 },
  sparklineData: WEEK.map((p) => ({ date: p.date, label: p.label, value: p.revenue })),
};

describe("Dashboard (phase 3)", () => {
  it("scales the 7-day bars to the week's real peak instead of a fixed ceiling", () => {
    const bars = buildRevenueBars(WEEK);
    expect(bars.map((b) => b.height)).toEqual([54, 64, 77, 104, 88, 69, 85]);
    expect(bars.filter((b) => b.isPeak).map((b) => b.label)).toEqual(["Sat"]);
    expect(bars.filter((b) => b.isToday).map((b) => b.label)).toEqual(["Tue"]);
    expect(bars[3]?.valueLabel).toBe("468k");
  });

  it("highlights the real best day of the seeded week", () => {
    const series = generateSeedDashboardMetrics().revenue7DaysSeries;
    const best = series.reduce((a, b) => (b.revenue > a.revenue ? b : a));
    const bars = buildRevenueBars(series);
    expect(bars.find((b) => b.isPeak)?.label).toBe(best.label);
    expect(new Set(bars.map((b) => b.height)).size).toBeGreaterThan(1);
  });

  it("handles an empty or all-zero week", () => {
    expect(buildRevenueBars([])).toEqual([]);
    const flat = buildRevenueBars(WEEK.map((p) => ({ ...p, revenue: 0 })));
    expect(flat.every((b) => b.height === 8 && !b.isPeak)).toBe(true);
  });

  it("formats trends and money", () => {
    expect(formatTrend(23.2)).toEqual({ text: "+23.2%", isUp: true });
    expect(formatTrend(-4.14)).toEqual({ text: "-4.1%", isUp: false });
    expect(formatTrend(0)).toEqual({ text: "0%", isUp: true });
    expect(formatMoney("ETB", 215400)).toBe("ETB 215,400");
  });

  it("renders the seeded dashboard in day and night, and while loading", () => {
    for (const mode of ["light", "dark"] as const) {
      theme.current = mode;
      const client = new QueryClient();
      client.setQueryData(queryKeys.dashboard.kpis(), generateSeedDashboardMetrics());
      client.setQueryData(queryKeys.insights.overview(), INSIGHTS);
      const tree = (
        <QueryClientProvider client={client}>
          <UiSchemeProvider scheme={mode}>
            <DashboardScreen />
          </UiSchemeProvider>
        </QueryClientProvider>
      );
      expect(() => renderToString(tree), mode).not.toThrow();
      client.clear();
    }
    theme.current = "light";

    const empty = new QueryClient();
    expect(() =>
      renderToString(
        <QueryClientProvider client={empty}>
          <DashboardScreen />
        </QueryClientProvider>,
      ),
    ).not.toThrow();
    empty.clear();
  });
});
