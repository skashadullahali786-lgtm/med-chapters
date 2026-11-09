import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { payments } from "@/db/schema";
import { getViewer } from "@/app/viewer";
import { validCheckoutSignature } from "@/lib/razorpay";
import { activatePaidOrder } from "@/lib/premium-activation";

/** Checkout success callback: verify Razorpay's signature, then activate Premium. */
export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return Response.json({ error: "Invalid origin" }, { status: 403 });
  const viewer = await getViewer();
  if (viewer.kind !== "reader" || !viewer.id)
    return Response.json({ error: "Sign in again to finish." }, { status: 401 });
  const input = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const orderId = String(input?.razorpay_order_id ?? "");
  const paymentId = String(input?.razorpay_payment_id ?? "");
  const signature = String(input?.razorpay_signature ?? "");
  if (!(await validCheckoutSignature(env.RAZORPAY_KEY_SECRET ?? "", orderId, paymentId, signature)))
    return Response.json({ error: "Payment could not be verified." }, { status: 400 });
  const order = (await getDb().select().from(payments).where(eq(payments.id, orderId)))[0];
  if (!order || "reader:" + order.readerId !== viewer.id)
    return Response.json({ error: "This payment belongs to another account." }, { status: 403 });
  const result = await activatePaidOrder(orderId, paymentId);
  if (!result.ok) return Response.json({ error: "Payment could not be applied." }, { status: 400 });
  return Response.json({ ok: true });
}
