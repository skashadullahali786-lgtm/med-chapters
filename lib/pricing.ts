import { env } from "cloudflare:workers";
import { and, eq, like } from "drizzle-orm";
import { getDb } from "@/db";
import { coupons, payments, readerSettings } from "@/db/schema";

import { discounted, normalCode, referralPercent } from "./discount";

export { discounted, normalCode, referralPercent };

/**
 * Checks a code for one buyer: an owner's coupon, or another reader's referral code (first
 * paid Premium only). Returns the discount and how the payment row records it.
 */
export async function discountFor(
  rawCode: string,
  buyerId: string,
): Promise<{ percent: number; coupon: string; label: string } | { error: string }> {
  const code = normalCode(rawCode);
  if (!code) return { error: "Enter a code." };
  const db = getDb();
  const coupon = (await db.select().from(coupons).where(eq(coupons.code, code)))[0];
  if (coupon) {
    if (!coupon.active) return { error: "This code is no longer active." };
    if (coupon.expiresAt && Date.parse(coupon.expiresAt) < Date.now())
      return { error: "This code has expired." };
    if (coupon.maxUses !== null && coupon.uses >= coupon.maxUses)
      return { error: "This code has been fully used." };
    return { percent: coupon.percent, coupon: code, label: `${coupon.percent}% off` };
  }
  const referrer = (
    await db.select().from(readerSettings).where(eq(readerSettings.referralCode, code))
  )[0];
  if (!referrer) return { error: "That code is not valid." };
  if (referrer.readerId === buyerId) return { error: "You cannot use your own referral code." };
  const paid = await db
    .select({ id: payments.id })
    .from(payments)
    .where(and(eq(payments.readerId, buyerId), eq(payments.status, "paid")));
  if (paid.length) return { error: "Referral codes are for a first Premium purchase only." };
  return {
    percent: referralPercent,
    coupon: "ref:" + code,
    label: `${referralPercent}% off (friend's referral)`,
  };
}

/** Number of paid purchases made with this reader's referral code (one free month each). */
export async function referralRewards(code: string) {
  const rows = await getDb()
    .select({ id: payments.id })
    .from(payments)
    .where(and(like(payments.coupon, "ref:" + code), eq(payments.status, "paid")));
  return rows.length;
}

/** Free trial length in days (TRIAL_DAYS, default 7; 0 turns trials off). */
export function trialDays() {
  const value = env.TRIAL_DAYS === undefined ? 7 : Number(env.TRIAL_DAYS);
  return Number.isInteger(value) && value >= 0 && value <= 30 ? value : 7;
}
