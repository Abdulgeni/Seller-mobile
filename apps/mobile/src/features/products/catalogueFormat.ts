// Pure helpers for the Catalogue tab, kept out of the route file so they can be tested.

/**
 * Reads a price the seller typed. Accepts thousands separators and spaces ("1,200", "24 500")
 * and up to two decimals. Returns null for anything that is not a positive amount.
 */
export function parsePriceInput(text: string): number | null {
  const cleaned = text.replace(/[\s,]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** "ETB 24,500", or "ETB 24,500.5" when there are cents. */
export function formatPrice(currency: string, price: number): string {
  return `${currency} ${price.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

/** "In Stock \u00B7 15" when in stock with a count, else the plain label. */
export function stockLine(inStock: boolean, stockCount: number, labels: { inStock: string; outOfStock: string }): string {
  if (!inStock) return labels.outOfStock;
  return stockCount > 0 ? `${labels.inStock} \u00B7 ${stockCount}` : labels.inStock;
}
