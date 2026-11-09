import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { payments, readers } from "@/db/schema";
import { extendPremium, planById } from "./razorpay";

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
  return { ok: true as const, premiumUntil };
}
