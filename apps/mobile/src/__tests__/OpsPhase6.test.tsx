import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { UiSchemeProvider } from "@repo/ui";
import OpsScreen from "../app/(tabs)/ops";

// Zustand stores report their initial state during server rendering, so the theme hook is
// mocked to hand out the real tokens for each palette and appearance mode.
const theme = vi.hoisted(() => ({ current: "light" as "light" | "dark", mode: "light" as "light" | "dark" | "system" }));
vi.mock("../features/theme/ThemeContext", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../features/theme/ThemeContext")>();
  const ui = await import("@repo/ui");
  return {
    ...actual,
    useAppTheme: () => ({
      theme: theme.current,
      isDark: theme.current === "dark",
      appearanceMode: theme.mode,
      colors: ui.colorTokens[theme.current],
      tokens: ui.tokens,
      setAppearanceMode: () => {},
      toggleTheme: () => {},
    }),
  };
});

describe("Vault & Ops (phase 6)", () => {
  it("renders in day and night for every appearance mode", () => {
    for (const palette of ["light", "dark"] as const) {
      for (const mode of ["light", "dark", "system"] as const) {
        theme.current = palette;
        theme.mode = mode;
        const tree = (
          <UiSchemeProvider scheme={palette}>
            <OpsScreen />
          </UiSchemeProvider>
        );
        expect(() => renderToString(tree), `${palette} ${mode}`).not.toThrow();
      }
    }
    theme.current = "light";
    theme.mode = "light";
  });

  it("shows no uptime or live-status claims it has no data for", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const source = fs.readFileSync(path.resolve(__dirname, "../app/(tabs)/ops.tsx"), "utf8");
    expect(source).not.toMatch(/SLA/);
    expect(source).not.toMatch(/99\.\d+%/);
    expect(source).not.toMatch(/"ONLINE"/);
  });
});
