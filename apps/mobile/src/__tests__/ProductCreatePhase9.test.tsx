import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ProductDraftSchema } from "@repo/schemas";
import { UiSchemeProvider } from "@repo/ui";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import CreateProductScreen from "../app/products/create";
import { CreateProductFormSchema, fieldText, variantCount } from "../features/products/createProductForm";

// expo-router and react-native share one stub module in this setup, so the mock extends it.
vi.mock("expo-router", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  Image: () => null,
  router: { push: () => {}, back: () => {} },
}));
vi.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: async () => ({ canceled: true, assets: [] }),
  launchCameraAsync: async () => ({ canceled: true, assets: [] }),
  requestCameraPermissionsAsync: async () => ({ granted: false }),
}));
vi.mock("../features/camera/AIStudioLightboxModal", () => ({ AIStudioLightboxModal: () => null }));
vi.mock("../features/camera/compression", () => ({ compressProductPhoto: async () => ({}) }));
vi.mock("../features/products/draftStorage", () => ({
  defaultDraftStorage: { loadDraft: async () => null, saveDraft: async () => {}, clearDraft: async () => {} },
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

const render = (mode: "light" | "dark") => {
  theme.current = mode;
  return renderToString(
    <QueryClientProvider client={new QueryClient()}>
      <UiSchemeProvider scheme={mode}>
        <CreateProductScreen />
      </UiSchemeProvider>
    </QueryClientProvider>,
  );
};

const base = { title: "Handwoven Kemis", description: "", category: "Apparel" as const };

describe("Add product (phase 9)", () => {
  it("never lists a product with someone else's photo", () => {
    const source = readFileSync(fileURLToPath(new URL("../app/products/create.tsx", import.meta.url)), "utf8");
    expect(source).not.toMatch(/unsplash|images\.unsplash|stock photo url/i);
    // A product with no photos is still a valid draft, so nothing needs to be invented.
    const draft = ProductDraftSchema.safeParse({
      draftId: "d1",
      title: "Handwoven Kemis",
      category: "Apparel",
      price: 24500,
      currency: "ETB",
      stockCount: 3,
      images: [],
      variants: [],
      tags: [],
      lastSavedAt: new Date().toISOString(),
    });
    expect(draft.success).toBe(true);
  });

  it("needs a typed price instead of a guessed one, and reads it like the catalogue", () => {
    expect(CreateProductFormSchema.safeParse({ ...base, stockCount: "0" }).success).toBe(false);
    expect(CreateProductFormSchema.safeParse({ ...base, price: "", stockCount: "0" }).success).toBe(false);
    expect(CreateProductFormSchema.safeParse({ ...base, price: "0", stockCount: "0" }).success).toBe(false);
    expect(CreateProductFormSchema.safeParse({ ...base, price: "abc", stockCount: "0" }).success).toBe(false);
    const ok = CreateProductFormSchema.safeParse({ ...base, price: "24,500", stockCount: "1,200" });
    expect(ok.success && ok.data).toMatchObject({ price: 24500, stockCount: 1200 });
    expect(CreateProductFormSchema.safeParse({ ...base, price: "100", stockCount: "-1" }).success).toBe(false);
    expect(CreateProductFormSchema.safeParse({ ...base, price: "100", stockCount: "2.5" }).success).toBe(false);
    expect(CreateProductFormSchema.safeParse({ ...base, title: "   ", price: "100", stockCount: "0" }).success).toBe(false);
  });

  it("counts variants the way the matrix makes them", () => {
    expect(variantCount(0, 0)).toBe(0);
    expect(variantCount(2, 0)).toBe(2);
    expect(variantCount(0, 3)).toBe(3);
    expect(variantCount(4, 4)).toBe(16);
  });

  it("keeps a zero visible in number fields", () => {
    expect(fieldText(0)).toBe("0");
    expect(fieldText(undefined)).toBe("");
    expect(fieldText(Number.NaN)).toBe("");
    expect(fieldText("24,500")).toBe("24,500");
  });

  it("renders in day and night", () => {
    // Host components are stubs here, so the screen's own body (chips, cards, the empty
    // photo state) runs for both palettes but no markup is printed.
    for (const mode of ["light", "dark"] as const) {
      expect(() => render(mode), mode).not.toThrow();
    }
    theme.current = "light";
  });

  it("uses icons and plain words instead of emoji, and invents no amounts", () => {
    const source = readFileSync(fileURLToPath(new URL("../app/products/create.tsx", import.meta.url)), "utf8");
    expect(source).not.toMatch(/[\u{1F300}-\u{1FAFF}\u2728]/u);
    expect(source).toContain("No photos yet");
    expect(source).toContain("Add to catalogue");
    expect(source).not.toMatch(/price:\s*3500|stockCount:\s*10\b/);
  });
});
