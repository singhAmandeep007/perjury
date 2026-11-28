/**
 * Cents to a price label.
 * @example formatPrice(1250) // "$12.50"
 */
export function formatPrice(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}
