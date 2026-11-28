import { test } from "node:test";
import assert from "node:assert/strict";
import { formatPrice } from "../src/format.js";

test("formats cents as dollars", () => {
  assert.equal(formatPrice(1250), "$12.50");
});
