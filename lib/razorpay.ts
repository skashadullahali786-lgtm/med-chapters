/*
 * Razorpay helpers: signatures and Premium date arithmetic. Pure functions, no I/O, so they can be
 * tested without the network. See app/api/payments/* for the routes that use them.
 */
import { premiumPlans } from "./plans";

const encoder = new TextEncoder();

async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index++) diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
}

/** Checkout success: signature = HMAC_SHA256(order_id + "|" + payment_id, key_secret). */
export async function validCheckoutSignature(
  secret: string,
  orderId: string,
  paymentId: string,
  signature: string,
) {
  if (!secret || !orderId || !paymentId || !/^[0-9a-f]{64}$/.test(signature)) return false;
  return sameText(await hmacHex(secret, orderId + "|" + paymentId), signature);
}

/** Webhooks: X-Razorpay-Signature = HMAC_SHA256(raw body, webhook secret). */
export async function validWebhookSignature(secret: string, body: string, signature: string) {
  if (!secret || !/^[0-9a-f]{64}$/.test(signature)) return false;
  return sameText(await hmacHex(secret, body), signature);
}

export function planById(id: string) {
  return premiumPlans.find((plan) => plan.id === id) ?? null;
}

/** Amount in paise, as Razorpay expects. */
export const amountFor = (planId: string) => (planById(planId)?.price ?? 0) * 100;

/** New Premium end date: extends an active pass, otherwise starts now. */
export function extendPremium(
  currentUntil: string | null | undefined,
  months: number,
  now = new Date(),
) {
  const current = currentUntil ? new Date(currentUntil) : null;
  const start = current && current.getTime() > now.getTime() ? current : now;
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + months);
  return end.toISOString();
}
