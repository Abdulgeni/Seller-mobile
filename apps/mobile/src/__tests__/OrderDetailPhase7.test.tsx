import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { generateSeedOrders, queryKeys } from "@repo/api";
import { getNextOrderStatuses } from "@repo/schemas";
import { UiSchemeProvider } from "@repo/ui";
import OrderDetailScreen from "../app/orders/[id]";
import {
  formatOrderMoment,
  orderedActions,
  statusTitle,
  transitionLabel,
} from "../features/orders/orderDetailFormat";

// The route reads its order id from the URL; the test hands one in per render. In this test
// setup expo-router and react-native share one stub module, so the mock extends it.
const route = vi.hoisted(() => ({ id: "" as string | undefined }));
vi.mock("expo-router", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useLocalSearchParams: () => ({ id: route.id }),
  router: { push: () => {}, back: () => {} },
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

describe("Order detail (phase 7)", () => {
  it("labels every next step with the seller's wording, not the raw status", () => {
    expect(transitionLabel("ACCEPTED")).toBe("Accept Order");
    expect(transitionLabel("PACKED")).toBe("Mark as Packed");
    expect(transitionLabel("SHIPPED")).toBe("Mark as Shipped");
    expect(transitionLabel("DELIVERED")).toBe("Mark as Delivered");
    expect(transitionLabel("CANCELLED")).toBe("Cancel Order");
  });

  it("always offers the forward step before cancelling", () => {
    expect(orderedActions(["CANCELLED", "ACCEPTED"])).toEqual(["ACCEPTED", "CANCELLED"]);
    for (const status of ["NEW", "ACCEPTED", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED"] as const) {
      const actions = orderedActions(getNextOrderStatuses(status));
      const cancelAt = actions.indexOf("CANCELLED");
      if (cancelAt !== -1) expect(cancelAt, status).toBe(actions.length - 1);
    }
  });

  it("formats moments and statuses for the timeline", () => {
    expect(formatOrderMoment("2026-10-27T10:00:00Z")).toMatch(/^Oct 27, \d{1,2}:00 (AM|PM)$/);
    expect(formatOrderMoment("not a date")).toBe("");
    expect(statusTitle("SHIPPED")).toBe("Shipped");
  });

  it("renders every seeded order in day and night", () => {
    const orders = generateSeedOrders();
    for (const mode of ["light", "dark"] as const) {
      theme.current = mode;
      for (const order of orders) {
        route.id = order.id;
        const client = new QueryClient();
        client.setQueryData(queryKeys.orders.detail(order.id), order);
        const tree = (
          <QueryClientProvider client={client}>
            <UiSchemeProvider scheme={mode}>
              <OrderDetailScreen />
            </UiSchemeProvider>
          </QueryClientProvider>
        );
        expect(() => renderToString(tree), `${mode} ${order.orderNumber}`).not.toThrow();
        client.clear();
      }
    }
    theme.current = "light";
  });

  it("renders the loading and missing-id states", () => {
    for (const id of ["ord_unknown", undefined]) {
      route.id = id;
      const client = new QueryClient();
      expect(() =>
        renderToString(
          <QueryClientProvider client={client}>
            <OrderDetailScreen />
          </QueryClientProvider>,
        ),
      ).not.toThrow();
      client.clear();
    }
  });
});
