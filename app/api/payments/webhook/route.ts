import { env } from "cloudflare:workers";
import { fullyRefundedPayment, validWebhookSignature } from "@/lib/razorpay";
import { activatePaidOrder, paidAmountFor, revokeRefundedPayment } from "@/lib/premium-activation";

type Event = {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        amount_refunded?: number;
        refund_status?: string;
        status?: string;
      };
    };
    refund?: { entity?: { payment_id?: string; amount?: number } };
  };
};

/**
 * Razorpay webhook. payment.captured / order.paid: a backup for readers who close the window
 * before the checkout callback finishes. payment.refunded / refund.processed: a full refund
 * takes back the Premium months that payment bought. Verified with the webhook secret; idempotent.
 */
export async function POST(req: Request) {
  const body = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!(await validWebhookSignature(env.RAZORPAY_WEBHOOK_SECRET ?? "", body, signature)))
    return new Response("Invalid signature", { status: 400 });
  const event = JSON.parse(body) as Event;
  const payment = event.payload?.payment?.entity;
  if (
    (event.event === "payment.captured" || event.event === "order.paid") &&
    payment?.id &&
    payment.order_id &&
    payment.status === "captured"
  )
    await activatePaidOrder(payment.order_id, payment.id, payment.amount);
  const refundId = event.payload?.refund?.entity?.payment_id;
  const known = refundId ? await paidAmountFor(refundId) : 0;
  const refunded = fullyRefundedPayment(event, () => known);
  if (refunded) await revokeRefundedPayment(refunded);
  return new Response("ok");
}
