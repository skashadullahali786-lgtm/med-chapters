import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { coupons, payments, readerSettings, readers } from "@/db/schema";
import { extendPremium, planById, shortenPremium } from "./razorpay";

/**
 * Marks an order paid and extends the reader's Premium. Safe to call twice (checkout callback and
 * webhook both call it): only the first call for an order changes anything.
 */
export async function activatePaidOrder(orderId: string, paymentId: string, paidAmount?: number) {
  const db = getDb();
  const order = (await db.select().from(payments).where(eq(payments.id, orderId)))[0];
  if (!order) return { ok: false as const, reason: "unknown order" };
  if (order.status === "paid") return { ok: true as const, already: true };
  if (paidAmount !== undefined && paidAmount !== order.amount)
    return { ok: false as const, reason: "amount mismatch" };
  const plan = planById(order.plan);
  if (!plan) return { ok: false as const, reason: "unknown plan" };
  const now = new Date().toISOString();
  // Claim the order first so a concurrent second call cannot extend Premium twice.
  const claimed = await db
    .update(payments)
    .set({ status: "paid", paymentId, paidAt: now })
    .where(and(eq(payments.id, orderId), eq(payments.status, "created")))
    .returning({ id: payments.id });
  if (!claimed.length) return { ok: true as const, already: true };
  const reader = (await db.select().from(readers).where(eq(readers.id, order.readerId)))[0];
  if (!reader) return { ok: false as const, reason: "reader missing" };
  const current = reader.plan === "premium" ? reader.premiumUntil : null;
  const premiumUntil = extendPremium(current, plan.months);
  await db.update(readers).set({ plan: "premium", premiumUntil }).where(eq(readers.id, reader.id));
  if (order.coupon) await rewardCode(order.coupon, reader.id);
  return { ok: true as const, premiumUntil };
}

/**
 * A payment was refunded in full: mark it refunded and take back the months it bought.
 * Safe to call more than once (Razorpay can send several refund events for one payment).
 */
export async function revokeRefundedPayment(paymentId: string) {
  const db = getDb();
  const claimed = await db
    .update(payments)
    .set({ status: "refunded" })
    .where(and(eq(payments.paymentId, paymentId), eq(payments.status, "paid")))
    .returning();
  const order = claimed[0];
  if (!order) return { ok: true as const, already: true };
  const reader = (await db.select().from(readers).where(eq(readers.id, order.readerId)))[0];
  if (!reader) return { ok: false as const, reason: "reader missing" };
  const months = planById(order.plan)?.months ?? 0;
  const premiumUntil =
    reader.plan === "premium" ? shortenPremium(reader.premiumUntil, months) : null;
  await db
    .update(readers)
    .set(premiumUntil ? { premiumUntil } : { plan: "free", premiumUntil: null })
    .where(eq(readers.id, reader.id));
  return { ok: true as const, premiumUntil };
}

/** The amount (paise) recorded for a payment, to tell a full refund from a partial one. */
export async function paidAmountFor(paymentId: string) {
  const row = (await getDb().select().from(payments).where(eq(payments.paymentId, paymentId)))[0];
  return row?.amount ?? 0;
}

/** After a paid order: count a coupon use, or give the referrer one free month. */
async function rewardCode(code: string, buyerId: string) {
  const db = getDb();
  if (!code.startsWith("ref:")) {
    await db
      .update(coupons)
      .set({ uses: sql`${coupons.uses} + 1` })
      .where(eq(coupons.code, code));
    return;
  }
  const referrer = (
    await db
      .select()
      .from(readerSettings)
      .where(eq(readerSettings.referralCode, code.slice(4)))
  )[0];
  if (!referrer || referrer.readerId === buyerId) return;
  const reader = (await db.select().from(readers).where(eq(readers.id, referrer.readerId)))[0];
  if (!reader) return;
  const current = reader.plan === "premium" ? reader.premiumUntil : null;
  await db
    .update(readers)
    .set({ plan: "premium", premiumUntil: extendPremium(current, 1) })
    .where(eq(readers.id, reader.id));
}
