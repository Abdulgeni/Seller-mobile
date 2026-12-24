import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { generateSeedProducts, queryKeys } from "@repo/api";
import { UiSchemeProvider } from "@repo/ui";
import ProductsScreen from "../app/(tabs)/products";
import { formatPrice, parsePriceInput, stockLine } from "../features/products/catalogueFormat";
import { ProductRowItem } from "../features/products/ProductRowItem";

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

const LABELS = { inStock: "In Stock", outOfStock: "Out of Stock" };

describe("Catalogue (phase 5)", () => {
  it("accepts prices typed with thousands separators", () => {
    expect(parsePriceInput("24500")).toBe(24500);
    expect(parsePriceInput("1,200")).toBe(1200);
    expect(parsePriceInput(" 24 500 ")).toBe(24500);
    expect(parsePriceInput("3200.50")).toBe(3200.5);
  });

  it("rejects prices that are not a positive amount", () => {
    for (const bad of ["", "0", "-5", "abc", "12.345", "1.2.3", "1e5", "ETB 100"]) {
      expect(parsePriceInput(bad), bad).toBeNull();
    }
  });

  it("formats prices and stock lines", () => {
    expect(formatPrice("ETB", 24500)).toBe("ETB 24,500");
    expect(formatPrice("ETB", 3200.5)).toBe("ETB 3,200.5");
    expect(stockLine(true, 15, LABELS)).toBe("In Stock \u00B7 15");
    expect(stockLine(true, 0, LABELS)).toBe("In Stock");
    expect(stockLine(false, 15, LABELS)).toBe("Out of Stock");
  });

  it("renders every seeded product row in day and night, normal and bulk-select", () => {
    const products = generateSeedProducts(30);
    for (const mode of ["light", "dark"] as const) {
      theme.current = mode;
      for (const [index, product] of products.entries()) {
        for (const isSelectMode of [false, true]) {
          const tree = (
            <UiSchemeProvider scheme={mode}>
              <ProductRowItem
                product={product}
                onToggleStock={() => {}}
                onQuickEditPrice={() => {}}
                isSelectMode={isSelectMode}
                isSelected={isSelectMode && index % 2 === 0}
                onSelect={() => {}}
                onLongPress={() => {}}
              />
            </UiSchemeProvider>
          );
          expect(() => renderToString(tree), `${mode} ${product.id} select=${isSelectMode}`).not.toThrow();
        }
      }
    }
    theme.current = "light";
  });

  it("renders the seeded catalogue in day and night, and while loading", () => {
    const products = generateSeedProducts(30);
    for (const mode of ["light", "dark"] as const) {
      theme.current = mode;
      const client = new QueryClient();
      client.setQueryData(queryKeys.products.list({ category: undefined, search: undefined }), products);
      const tree = (
        <QueryClientProvider client={client}>
          <UiSchemeProvider scheme={mode}>
            <ProductsScreen />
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
          <ProductsScreen />
        </QueryClientProvider>,
      ),
    ).not.toThrow();
    empty.clear();
  });
});
