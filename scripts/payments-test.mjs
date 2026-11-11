// Razorpay helpers: checkout and webhook signatures, plan amounts and Premium date extension.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    const internal = /^\.\/(plans)$/.test(specifier) && context.parentURL?.includes("/lib/");
    return nextResolve(internal ? specifier + ".ts" : specifier, context);
  },
});

const { validCheckoutSignature, validWebhookSignature, amountFor, extendPremium, planById } =
  await import("../lib/razorpay.ts");

const secret = "test_secret_value";
const sign = (message, key = secret) => createHmac("sha256", key).update(message).digest("hex");

// 1. Checkout signature = HMAC(order_id|payment_id).
const good = sign("order_ABC|pay_XYZ");
assert.equal(await validCheckoutSignature(secret, "order_ABC", "pay_XYZ", good), true);
assert.equal(await validCheckoutSignature(secret, "order_ABC", "pay_OTHER", good), false);
assert.equal(await validCheckoutSignature("wrong", "order_ABC", "pay_XYZ", good), false);
assert.equal(await validCheckoutSignature(secret, "order_ABC", "pay_XYZ", "not-hex"), false);
assert.equal(await validCheckoutSignature("", "order_ABC", "pay_XYZ", good), false);

// 2. Webhook signature = HMAC(raw body).
const body = '{"event":"payment.captured"}';
assert.equal(await validWebhookSignature("wh", body, sign(body, "wh")), true);
assert.equal(await validWebhookSignature("wh", body + " ", sign(body, "wh")), false);
assert.equal(await validWebhookSignature("", body, sign(body, "")), false);

// 3. Amounts in paise come only from the server's plan list.
assert.equal(amountFor("monthly"), 4900);
assert.equal(amountFor("half-year"), 19900);
assert.equal(amountFor("yearly"), 29900);
assert.equal(amountFor("free-forever"), 0);
assert.equal(planById("yearly").months, 12);

// 4. Premium extends an active pass, otherwise starts now.
const now = new Date("2026-11-09T10:00:00Z");
assert.equal(extendPremium(null, 1, now), "2026-12-09T10:00:00.000Z");
assert.equal(extendPremium("2026-10-01T00:00:00Z", 6, now), "2027-05-09T10:00:00.000Z");
assert.equal(extendPremium("2027-01-01T00:00:00Z", 12, now), "2028-01-01T00:00:00.000Z");

console.log("Payment tests passed.");

// 5. Refunds: a full refund takes back the months; partial refunds keep Premium.
{
  const { shortenPremium, fullyRefundedPayment } = await import("../lib/razorpay.ts");
  const at = new Date("2026-11-10T00:00:00Z");
  assert.equal(shortenPremium("2027-11-10T00:00:00.000Z", 12, at), null);
  assert.equal(shortenPremium("2028-05-10T00:00:00.000Z", 12, at), "2027-05-10T00:00:00.000Z");
  assert.equal(shortenPremium(null, 1, at), null);
  const full = {
    event: "payment.refunded",
    payload: {
      payment: {
        entity: { id: "pay_1", amount: 49900, amount_refunded: 49900, refund_status: "full" },
      },
    },
  };
  assert.equal(fullyRefundedPayment(full), "pay_1");
  const partial = {
    event: "payment.refunded",
    payload: {
      payment: {
        entity: { id: "pay_2", amount: 49900, amount_refunded: 10000, refund_status: "partial" },
      },
    },
  };
  assert.equal(fullyRefundedPayment(partial), null);
  const processed = {
    event: "refund.processed",
    payload: { refund: { entity: { payment_id: "pay_3", amount: 49900 } } },
  };
  assert.equal(
    fullyRefundedPayment(processed, () => 49900),
    "pay_3",
  );
  assert.equal(
    fullyRefundedPayment(processed, () => 99900),
    null,
  );
  assert.equal(fullyRefundedPayment({ event: "payment.captured", payload: full.payload }), null);
  console.log("Refund tests passed.");
}
