import { test } from "node:test";
import assert from "node:assert/strict";
import { checkout } from "../src/checkout.js";

const skip = process.env.PRICING_URL ? false : "PRICING_URL is not set";

test("adds tax to the order", { skip }, async () => {
  const order = await checkout([{ price: 100, quantity: 1 }], "IN");
  assert.equal(order.amount, 118);
});
