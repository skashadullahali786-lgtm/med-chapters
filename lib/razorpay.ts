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

/** Premium end date after taking back a refunded pass; null when nothing is left. */
export function shortenPremium(
  currentUntil: string | null | undefined,
  months: number,
  now = new Date(),
) {
  if (!currentUntil) return null;
  const end = new Date(currentUntil);
  end.setUTCMonth(end.getUTCMonth() - months);
  return end.getTime() > now.getTime() ? end.toISOString() : null;
}

type RefundEvent = {
  event?: string;
  payload?: {
    payment?: {
      entity?: { id?: string; amount?: number; amount_refunded?: number; refund_status?: string };
    };
    refund?: { entity?: { payment_id?: string; amount?: number } };
  };
};

/**
 * The payment a webhook says was refunded in full, or null. Partial refunds keep Premium
 * (an editor can still cancel it on the Members page).
 */
export function fullyRefundedPayment(event: RefundEvent, paidAmount?: (id: string) => number) {
  if (!["payment.refunded", "refund.processed", "refund.created"].includes(event.event ?? ""))
    return null;
  const payment = event.payload?.payment?.entity;
  const refund = event.payload?.refund?.entity;
  const id = payment?.id ?? refund?.payment_id;
  if (!id) return null;
  if (payment?.refund_status === "full") return id;
  if (payment?.amount && (payment.amount_refunded ?? 0) >= payment.amount) return id;
  const paid = paidAmount?.(id);
  if (paid && (refund?.amount ?? 0) >= paid) return id;
  return null;
}
