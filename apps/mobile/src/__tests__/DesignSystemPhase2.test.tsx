import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Badge,
  badgeColors,
  type BadgeVariant,
  Button,
  buttonColors,
  type ButtonVariant,
  Card,
  colorTokens,
  EmptyState,
  Input,
  Skeleton,
  SparklineChart,
  TibebBand,
  UiSchemeProvider,
  type UiScheme,
} from "@repo/ui";
import { dockPalette, LuxuryFloatingDock } from "../features/navigation/LuxuryFloatingDock";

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

/** Contrast of text on a background that may be translucent over `base`. */
function contrast(text: string, background: string, base: string): number {
  const bg = over(background, base);
  const fg = over(text, `rgb(${Math.round(bg[0])}, ${Math.round(bg[1])}, ${Math.round(bg[2])})`);
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const SCHEMES: UiScheme[] = ["light", "dark"];
const BUTTONS: ButtonVariant[] = ["primary", "secondary", "danger", "outline", "gold"];
const BADGES: BadgeVariant[] = [
  "new", "accepted", "packed", "shipped", "delivered", "cancelled",
  "critical", "warning", "success", "info", "default",
];

describe("Emerald & Gold shared components (phase 2)", () => {
  it("keeps every button label at 4.5:1 or better in day and night", () => {
    for (const scheme of SCHEMES) {
      const surface = colorTokens[scheme].bgSurface;
      for (const variant of BUTTONS) {
        const c = buttonColors(variant, scheme);
        const bg = c.background === "transparent" ? surface : c.background;
        expect(contrast(c.text, bg, surface), `${scheme} ${variant}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("uses the bright gold at night and the deep gold by day", () => {
    expect(buttonColors("gold", "dark").background).toBe(colorTokens.dark.gold);
    expect(buttonColors("gold", "light").background).toBe(colorTokens.light.gold);
    expect(buttonColors("gold", "dark", true).background).toBe(colorTokens.dark.bgRaised);
  });

  it("keeps every badge label at 4.5:1 or better on a card in day and night", () => {
    for (const scheme of SCHEMES) {
      const surface = colorTokens[scheme].bgSurface;
      for (const variant of BADGES) {
        const c = badgeColors(variant, scheme);
        expect(contrast(c.text, c.background, surface), `${scheme} ${variant}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("keeps the dock's tabs, centre glyph and unread badge readable in day and night", () => {
    for (const isDark of [false, true]) {
      const p = dockPalette(isDark);
      const canvas = colorTokens[isDark ? "dark" : "light"].bgCanvas;
      expect(contrast(p.active, p.capsule, canvas), `active ${isDark}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.inactive, p.capsule, canvas), `inactive ${isDark}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.centerGlyph, p.centerFill, canvas), `centre ${isDark}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.badgeText, p.badgeFill, canvas), `badge ${isDark}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(dockPalette(true).active).toBe(colorTokens.dark.gold);
  });

  it("renders every shared component in both palettes", () => {
    for (const scheme of SCHEMES) {
      const tree = (
        <UiSchemeProvider scheme={scheme}>
          {/* Side by side, not nested: the test stub's View renders nothing, so nested components would not run. */}
          <Card variant="raised">
            <Skeleton height={12} />
          </Card>
          <Card variant="flat">
            <Skeleton height={12} />
          </Card>
          <Card>
            <Skeleton height={12} />
          </Card>
          <Button title="Request payout" variant="gold" onPress={() => {}} />
          <Button title="Decline" variant="outline" size="sm" onPress={() => {}} />
          <Button title="Remove" variant="danger" size="lg" onPress={() => {}} />
          <Button title="Saving" loading onPress={() => {}} />
          <Button title="Locked" disabled onPress={() => {}} />
          <Badge label="NEW" variant="new" size="sm" />
          <Badge label="DELIVERED" variant="delivered" />
          <Input label="Search" placeholder="Search orders" onFocus={vi.fn()} />
          <Input label="Price" error="Required" />
          <Skeleton width={120} height={16} />
          <TibebBand count={12} />
          <SparklineChart data={[{ value: 245000, label: "Wed" }, { value: 468000, label: "Sat" }]} />
          <SparklineChart data={[]} />
          <EmptyState title="No orders yet" description="New orders appear here." actionTitle="Add product" onAction={() => {}} />
        </UiSchemeProvider>
      );
      expect(() => renderToString(tree), scheme).not.toThrow();
    }
  });

  it("renders the floating dock with an unread badge", () => {
    const props = {
      state: {
        index: 1,
        routes: [
          { key: "index-1", name: "index" },
          { key: "orders-1", name: "orders" },
          { key: "products-1", name: "products" },
          { key: "ops-1", name: "ops" },
        ],
      },
      descriptors: {},
      emitter: { emit: vi.fn().mockReturnValue({ defaultPrevented: false }) },
      navigateToTab: vi.fn(),
      insets: { top: 0, bottom: 20, left: 0, right: 0 },
    };
    const client = new QueryClient();
    const tree = (
      <QueryClientProvider client={client}>
        {React.createElement(LuxuryFloatingDock, props as never)}
      </QueryClientProvider>
    );
    expect(() => renderToString(tree)).not.toThrow();
    client.clear();
  });
});
