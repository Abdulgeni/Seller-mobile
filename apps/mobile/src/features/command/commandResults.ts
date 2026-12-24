// Search for the command palette, kept out of the modal so it can be tested.
import type { Order, Product } from "@repo/schemas";

export interface CommandAction {
  id: string;
  title: string;
  subtitle: string;
  /** Extra words the action is found by, e.g. "theme" for Settings. */
  keywords?: string;
}

export interface CommandResults<A extends CommandAction> {
  actions: A[];
  products: Product[];
  orders: Order[];
}

const MAX_PER_GROUP = 6;

function normalise(text: string): string {
  return text.toLowerCase().replace(/[#\s]+/g, " ").trim();
}

/** Every word typed must appear somewhere in the text, in any order. */
function matches(haystack: string, words: string[]): boolean {
  const text = normalise(haystack);
  return words.every((w) => text.includes(w));
}

/**
 * Filters actions, products and orders by what the seller typed. With nothing typed only the
 * actions show. Products and orders come from what the app has already loaded.
 */
export function searchCommands<A extends CommandAction>(
  query: string,
  actions: readonly A[],
  products: readonly Product[],
  orders: readonly Order[],
): CommandResults<A> {
  const words = normalise(query).split(" ").filter(Boolean);
  if (words.length === 0) return { actions: [...actions], products: [], orders: [] };

  return {
    actions: actions.filter((a) => matches(`${a.title} ${a.subtitle} ${a.keywords ?? ""}`, words)),
    products: products
      .filter((p) => matches(`${p.title} ${p.category} ${p.id}`, words))
      .slice(0, MAX_PER_GROUP),
    orders: orders
      .filter((o) => matches(`${o.orderNumber} ${o.id} ${o.customer.name} ${o.status}`, words))
      .slice(0, MAX_PER_GROUP),
  };
}

export function resultCount<A extends CommandAction>(results: CommandResults<A>): number {
  return results.actions.length + results.products.length + results.orders.length;
}
