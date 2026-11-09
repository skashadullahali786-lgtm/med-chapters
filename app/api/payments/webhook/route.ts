import { env } from "cloudflare:workers";
import { validWebhookSignature } from "@/lib/razorpay";
import { activatePaidOrder } from "@/lib/premium-activation";

type Event = {
  event?: string;
  payload?: {
    payment?: { entity?: { id?: string; order_id?: string; amount?: number; status?: string } };
  };
};

/**
 * Razorpay webhook (payment.captured / order.paid). A backup for readers who close the window
 * before the checkout callback finishes. Verified with the webhook secret; idempotent.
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
  return new Response("ok");
}
