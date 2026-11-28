import { total } from "./cart.js";

/**
 * Builds an order, adding tax from the pricing service.
 * @example await checkout(items, "IN") // { amount: 118, region: "IN" }
 */
export async function checkout(items, region) {
  const res = await fetch(`${process.env.PRICING_URL}/tax/${region}`);
  const { rate } = await res.json();
  return { amount: total(items) * rate, region };
}
