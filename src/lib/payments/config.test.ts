import assert from "node:assert/strict";
import test from "node:test";
import { parsePaymentLink } from "./config.ts";

test("accepts Razorpay https links only", () => {
  assert.equal(parsePaymentLink("https://rzp.io/l/abc"), "https://rzp.io/l/abc");
  assert.equal(parsePaymentLink("https://pages.razorpay.com/pl_1"), "https://pages.razorpay.com/pl_1");
  for (const bad of [undefined, "", "nope", "http://rzp.io/l/abc", "https://evilrzp.io/x", "https://rzp.io.evil.com/x", "javascript:alert(1)"]) {
    assert.equal(parsePaymentLink(bad), null);
  }
});
