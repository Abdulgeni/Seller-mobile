// What saving the product page should send, kept out of the route file so it can be tested.
import { parsePriceInput } from "./catalogueFormat";

export interface ProductEditPlan {
  /** The typed price is not a valid positive amount. */
  invalidPrice: boolean;
  /** New price to send, when it differs from the saved one. */
  price?: number;
  /** New stock state to send, when it differs from the saved one. */
  inStock?: boolean;
  /** Nothing differs from what is saved. */
  unchanged: boolean;
}

export function planProductEdit(
  saved: { price: number; inStock: boolean },
  priceText: string,
  inStock: boolean,
): ProductEditPlan {
  const parsed = parsePriceInput(priceText);
  if (parsed === null) return { invalidPrice: true, unchanged: false };
  const plan: ProductEditPlan = { invalidPrice: false, unchanged: true };
  if (parsed !== saved.price) {
    plan.price = parsed;
    plan.unchanged = false;
  }
  if (inStock !== saved.inStock) {
    plan.inStock = inStock;
    plan.unchanged = false;
  }
  return plan;
}
