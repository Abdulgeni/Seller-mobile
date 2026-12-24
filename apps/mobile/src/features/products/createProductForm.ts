// Form rules for adding a product, kept out of the route file so they can be tested.
import { ProductCategorySchema } from "@repo/schemas";
import { z } from "zod";
import { parsePriceInput } from "./catalogueFormat";

/** Turns typed text into a number for the schema; anything unreadable becomes NaN so it is rejected. */
function readNumber(value: unknown, parse: (text: string) => number | null): unknown {
  if (typeof value === "number") return value;
  if (typeof value === "string") return parse(value) ?? Number.NaN;
  return Number.NaN;
}

const parseCount = (text: string): number | null => {
  const cleaned = text.replace(/[\s,]/g, "");
  return /^\d+$/.test(cleaned) ? Number(cleaned) : null;
};

export const CreateProductFormSchema = z.object({
  title: z.string().trim().min(1, "Give the piece a title").max(200),
  description: z.string().max(2000).default(""),
  category: ProductCategorySchema,
  // No default price: the seller must type one, so nothing is listed at a guessed amount.
  price: z.preprocess(
    (v) => readNumber(v, parsePriceInput),
    z.number({ invalid_type_error: "Enter a price above zero, e.g. 24,500" }).positive("Enter a price above zero"),
  ),
  stockCount: z.preprocess(
    (v) => readNumber(v, parseCount),
    z.number({ invalid_type_error: "Enter how many you have (0 if none)" }).int().nonnegative(),
  ),
});

export type CreateProductForm = z.infer<typeof CreateProductFormSchema>;

/** How many variants "Generate" will make: one per size and colour pair, or per one of them. */
export function variantCount(sizes: number, colors: number): number {
  if (sizes === 0 && colors === 0) return 0;
  return Math.max(sizes, 1) * Math.max(colors, 1);
}

/** Shows a number field's value; 0 stays visible instead of turning blank. */
export function fieldText(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "number" && Number.isNaN(value)) return "";
  return String(value);
}
