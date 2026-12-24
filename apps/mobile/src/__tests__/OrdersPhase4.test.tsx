import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { generateSeedOrders, queryKeys } from "@repo/api";
import { UiSchemeProvider } from "@repo/ui";
import OrdersScreen from "../app/(tabs)/orders";
import { OrderListCard } from "../features/orders/OrderListCard";
import {
  customerInitials,
  formatOrderTotal,
  itemsSummary,
  orderStatusIcon,
  orderStatusVariant,
} from "../features/orders/orderListFormat";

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

describe("Orders list (phase 4)", () => {
  it("maps every order status to the shared badge palette and an icon", () => {
    expect(orderStatusVariant("NEW")).toBe("new");
    expect(orderStatusVariant("ACCEPTED")).toBe("accepted");
    expect(orderStatusVariant("PACKED")).toBe("packed");
    expect(orderStatusVariant("SHIPPED")).toBe("shipped");
    expect(orderStatusVariant("DELIVERED")).toBe("delivered");
    expect(orderStatusVariant("CANCELLED")).toBe("cancelled");
    expect(orderStatusIcon("SHIPPED")).toBe("airplane");
  });

  it("builds initials from customer names", () => {
    expect(customerInitials("Dawit Alemu")).toBe("DA");
    expect(customerInitials("  Selamawit   Desta  ")).toBe("SD");
    expect(customerInitials("Hana Tesfaye Bekele")).toBe("HB");
    expect(customerInitials("Abebe")).toBe("AB");
    expect(customerInitials("   ")).toBe("?");
  });

  it("summarises the items from the order itself", () => {
    expect(itemsSummary([{ productTitle: "Menen Habesha Kemis", quantity: 2 }])).toBe("Menen Habesha Kemis \u00D7 2");
    expect(
      itemsSummary([
        { productTitle: "Sidama Guji (1kg)", quantity: 1 },
        { productTitle: "Harar Longberry (1kg)", quantity: 3 },
      ]),
    ).toBe("Sidama Guji (1kg) \u00D7 1 \u00B7 +1 more");
    expect(itemsSummary([])).toBe("No items");
  });

  it("formats totals without padding whole birr", () => {
    expect(formatOrderTotal("ETB", 49350)).toBe("ETB 49,350");
    expect(formatOrderTotal("ETB", 49350.5)).toBe("ETB 49,350.5");
  });

  it("renders the seeded order list in day and night, and while loading", () => {
    const seeded = generateSeedOrders();
    expect(seeded.length).toBeGreaterThan(0);
    for (const mode of ["light", "dark"] as const) {
      theme.current = mode;
      const client = new QueryClient();
      client.setQueryData(
        [...queryKeys.orders.lists(), { status: undefined, search: undefined, dateFilter: "ALL" }],
        seeded,
      );
      const tree = (
        <QueryClientProvider client={client}>
          <UiSchemeProvider scheme={mode}>
            <OrdersScreen />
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
          <OrdersScreen />
        </QueryClientProvider>,
      ),
    ).not.toThrow();
    empty.clear();
  });

  it("renders a card for every seeded order in day and night", () => {
    for (const mode of ["light", "dark"] as const) {
      theme.current = mode;
      for (const order of generateSeedOrders()) {
        const tree = (
          <UiSchemeProvider scheme={mode}>
            <OrderListCard order={order} />
          </UiSchemeProvider>
        );
        expect(() => renderToString(tree), `${mode} ${order.orderNumber}`).not.toThrow();
      }
    }
    theme.current = "light";
  });

  it("summarises every seeded order without throwing", () => {
    for (const order of generateSeedOrders()) {
      expect(itemsSummary(order.items).length).toBeGreaterThan(0);
      expect(customerInitials(order.customer.name)).toMatch(/^[A-Z?]{1,2}$/);
    }
  });
});
