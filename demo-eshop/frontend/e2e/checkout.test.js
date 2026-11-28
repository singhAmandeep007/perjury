import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "../src/client.js";
import { formatPrice } from "../src/format.js";

const client = createClient(process.env.BACKEND_URL);

test("a shopper sees products and a cart total", async () => {
  const products = await client.products();
  assert.equal(products.length, 2);
  const { total } = await client.cartTotal([{ id: "mug", qty: 2 }]);
  assert.equal(formatPrice(total), "$25.00");
});

test("a shopper can sign in", async () => {
  assert.deepEqual(await client.login("demo", "demo1234"), { ok: true });
});
