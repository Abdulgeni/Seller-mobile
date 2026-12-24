import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { generateSeedOrders, generateSeedProducts, queryKeys } from "@repo/api";
import type { CustomerMessage, PaymentTransaction } from "@repo/schemas";
import { colorTokens, UiSchemeProvider } from "@repo/ui";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { AIStudioLightboxModal, BACKDROPS } from "../features/camera/AIStudioLightboxModal";
import { CustomerMessagesModal, deliveryMark } from "../features/messages/CustomerMessagesModal";
import { PackingSlipExportModal } from "../features/orders/PackingSlipExportModal";
import {
  failureText,
  fillReply,
  normalisePhone,
  packingSlipText,
  providerLabel,
  QUICK_REPLIES,
  unitCount,
} from "../features/orders/sheetFormat";
import { PaymentSheetModal } from "../features/payments/PaymentSheetModal";
import { defaultPaymentService } from "../features/payments/paymentService";
import { StorefrontPreviewModal, storefrontSummary } from "../features/storefront/StorefrontPreviewModal";
import { isDemoBackend } from "../features/system/demoMode";

// expo-router and react-native share one stub module in this setup, so the mock extends it.
vi.mock("expo-router", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  Image: () => null,
  FlatList: () => null,
  Share: { share: async () => ({}) },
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

// --- WCAG contrast ---
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const source = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const SHEETS = [
  "../features/payments/PaymentSheetModal.tsx",
  "../features/messages/CustomerMessagesModal.tsx",
  "../features/orders/PackingSlipExportModal.tsx",
  "../features/camera/AIStudioLightboxModal.tsx",
  "../features/storefront/StorefrontPreviewModal.tsx",
  "../features/orders/sheetFormat.ts",
];

const order = generateSeedOrders()[0]!;

const render = (node: React.ReactNode, mode: "light" | "dark", client = new QueryClient()) => {
  theme.current = mode;
  return renderToString(
    <QueryClientProvider client={client}>
      <UiSchemeProvider scheme={mode}>{node}</UiSchemeProvider>
    </QueryClientProvider>,
  );
};

const paidTx: PaymentTransaction = {
  id: "tx_1",
  orderId: order.id,
  vendorId: order.vendorId,
  amount: 1500,
  currency: "ETB",
  customerPhone: "+251911234567",
  provider: "CBE",
  state: "SUCCESS",
  providerReference: "CBE-FT123",
  idempotencyKey: "k1",
  checkoutRequestId: "CBE_REQ_1",
  initiatedAt: "2026-10-28T10:00:00.000Z",
  completedAt: "2026-10-28T10:00:03.000Z",
};

describe("Payment, messages, packing slip, backdrop and store preview (phase 11)", () => {
  it("reads phone numbers the way sellers type them", () => {
    expect(normalisePhone("0911 234 567")).toBe("+251911234567");
    expect(normalisePhone("0711-456-789")).toBe("+251711456789");
    expect(normalisePhone("911234567")).toBe("+251911234567");
    expect(normalisePhone("251911234567")).toBe("+251911234567");
    expect(normalisePhone("+254 712 345 678")).toBe("+254712345678");
    expect(normalisePhone("12345")).toBeNull();
    expect(normalisePhone("")).toBeNull();
    expect(normalisePhone("call me")).toBeNull();
  });

  it("explains a failed payment in plain words and never invents a success", () => {
    expect(failureText({ state: "FAILED", failureReason: "INSUFFICIENT_FUNDS" })).toMatch(/balance/);
    expect(failureText({ state: "CANCELLED" })).toMatch(/declined/);
    expect(failureText({ state: "TIMEOUT" })).toMatch(/in time/);
    expect(failureText(null, "custom")).toBe("custom");
    expect(providerLabel("MPESA")).toBe("M-Pesa");
    const sheet = source("../features/payments/PaymentSheetModal.tsx");
    // The old sheet marked a payment as paid when no answer came back.
    expect(sheet).toContain('setStatus("WAITING")');
    expect(sheet).not.toMatch(/Simulated settlement/);
  });

  it("writes an honest receipt", () => {
    const receipt = defaultPaymentService.formatReceiptText(paidTx);
    expect(receipt).toContain("TRANSACTION RECEIPT");
    expect(receipt).toContain("Status:      Paid");
    expect(receipt).toContain("CBE-FT123");
    expect(receipt).not.toMatch(/ATELIER|OFFICIAL|National Payment Switch|CONFIRMED|artisans/i);
    expect(receipt).not.toContain("DEMO");
    expect(defaultPaymentService.formatReceiptText(paidTx, { demo: true })).toContain("DEMO - no money was moved");
    expect(defaultPaymentService.formatReceiptText({ ...paidTx, state: "FAILED" })).toContain("Status:      FAILED");
  });

  it("knows when it is talking to the demo backend", () => {
    expect(isDemoBackend({})).toBe(true);
    expect(isDemoBackend({ EXPO_PUBLIC_MOCK_NETWORK: "true" })).toBe(true);
    expect(isDemoBackend({ EXPO_PUBLIC_MOCK_NETWORK: "false" })).toBe(false);
  });

  it("fills quick replies with the order's own details and promises nothing", () => {
    const sample = { orderNumber: "ORD-7", customer: { ...order.customer, name: "  Selam Bekele " } };
    expect(fillReply("Hello {name}, order {order}.", sample)).toBe("Hello Selam, order ORD-7.");
    for (const reply of QUICK_REPLIES) {
      const text = fillReply(reply.template, sample);
      expect(text).not.toMatch(/\{|\}/);
      expect(text).not.toMatch(/hour|minute|today|M-Pesa|Telebirr|guarantee/i);
    }
    expect(deliveryMark("sending").label).toBe("Sending");
    expect(deliveryMark("sent").icon).toBe("checkmark");
    expect(deliveryMark("delivered").icon).toBe("checkmark-done");
  });

  it("prints a packing slip with only real order details", () => {
    const slip = packingSlipText(order);
    expect(slip).toContain(order.orderNumber);
    expect(slip).toContain(order.customer.shippingAddress);
    for (const item of order.items) expect(slip).toContain(item.productTitle);
    expect(slip).toContain(`${unitCount(order)} piece`);
    expect(slip).not.toMatch(/OFFICIAL|Verification|Hash|INSPECTED|EXPORT READY|Fulfillment Center|\|\|\|/i);
  });

  it("describes the store preview from the real catalogue", () => {
    expect(storefrontSummary([])).toBe("No products yet");
    expect(storefrontSummary([{ inStock: true }, { inStock: false }])).toBe("2 pieces \u00B7 1 in stock");
    const many = Array.from({ length: 25 }, () => ({ inStock: true }));
    expect(storefrontSummary(many)).toContain("showing the first 20");
    expect(BACKDROPS.length).toBeGreaterThanOrEqual(3);
  });

  it("opens every sheet in day and night", () => {
    const client = new QueryClient();
    const messages: CustomerMessage[] = [
      { id: "m1", orderId: order.id, sender: "customer", text: "Hi", timestamp: "2026-10-28T10:00:00.000Z", status: "delivered" },
      { id: "m2", orderId: order.id, sender: "seller", text: "Hello", timestamp: "2026-10-28T10:01:00.000Z", status: "sent" },
    ];
    client.setQueryData(queryKeys.messages.byOrder(order.id), messages);
    client.setQueryData(queryKeys.products.list(), generateSeedProducts(6));
    for (const mode of ["light", "dark"] as const) {
      expect(() => render(<PaymentSheetModal order={order} visible onClose={() => {}} onSuccess={() => {}} />, mode, client), `pay ${mode}`).not.toThrow();
      expect(() => render(<CustomerMessagesModal order={order} visible onClose={() => {}} />, mode, client), `msg ${mode}`).not.toThrow();
      expect(() => render(<PackingSlipExportModal order={order} visible onClose={() => {}} />, mode, client), `slip ${mode}`).not.toThrow();
      expect(() => render(<AIStudioLightboxModal visible imageUri="file:///p.jpg" onClose={() => {}} />, mode, client), `backdrop ${mode}`).not.toThrow();
      expect(() => render(<StorefrontPreviewModal visible onClose={() => {}} />, mode, client), `store ${mode}`).not.toThrow();
    }
    theme.current = "light";
  });

  it("drops the invented claims, emoji and fake actions", () => {
    for (const file of SHEETS) {
      const text = source(file);
      expect(text, file).not.toMatch(/[\u{1F300}-\u{1FAFF}\u2728\u2726\u2713\u2715]/u);
      expect(text, file).not.toMatch(
        /CERTIFIED|100% Halal|SAME-DAY|Instant Checkout|Addis Ababa|OFFICIAL|Verification Hash|INSPECTED|AI Studio Retouch|Segmenting|within 2 hours|Atelier/i,
      );
    }
    // The backdrop preview cannot change a photo, so it offers no "apply".
    expect(source("../features/camera/AIStudioLightboxModal.tsx")).not.toMatch(/onApply|enhancePhoto/);
    expect(source("../app/products/create.tsx")).not.toMatch(/onApply|"Studio"/);
  });

  it("keeps the paper slip and message bubbles readable", () => {
    const paper = colorTokens.light;
    expect(contrast(paper.textPrimary, paper.bgSurface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(paper.textSecondary, paper.bgSurface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(paper.textSecondary, paper.bgRaised)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(paper.textTertiary, paper.bgSurface)).toBeGreaterThanOrEqual(4.5);
    const hero = colorTokens.dark;
    expect(contrast(hero.textSecondary, hero.bgCanvas)).toBeGreaterThanOrEqual(4.5);
    for (const mode of ["light", "dark"] as const) {
      const c = colorTokens[mode];
      expect(contrast(c.textInverse, c.gold), `${mode} seller bubble`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.textTertiary, c.bgCanvas), `${mode} time`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
