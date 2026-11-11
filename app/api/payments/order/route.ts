import { env } from "cloudflare:workers";
import { getDb } from "@/db";
import { payments } from "@/db/schema";
import { getViewer } from "@/app/viewer";
import { amountFor, planById } from "@/lib/razorpay";
import { paymentsEnabled } from "@/lib/payments-config";
import { discountFor, discounted } from "@/lib/pricing";

/** Creates a Razorpay order for a signed-in reader and returns what Checkout needs. */
export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return Response.json({ error: "Invalid origin" }, { status: 403 });
  if (!paymentsEnabled())
    return Response.json({ error: "Payments are not open yet." }, { status: 503 });
  const viewer = await getViewer();
  if (viewer.kind !== "reader" || !viewer.id)
    return Response.json({ error: "Sign in to buy Premium." }, { status: 401 });
  const input = (await req.json().catch(() => null)) as { plan?: unknown; code?: unknown } | null;
  const plan = planById(typeof input?.plan === "string" ? input.plan : "");
  if (!plan) return Response.json({ error: "Choose a plan." }, { status: 400 });
  const readerId = viewer.id.replace(/^reader:/, "");
  // A coupon or referral code is checked again here; the browser's price is never trusted.
  let amount = amountFor(plan.id);
  let coupon: string | null = null;
  if (typeof input?.code === "string" && input.code.trim()) {
    const discount = await discountFor(input.code, readerId);
    if ("error" in discount) return Response.json(discount, { status: 400 });
    amount = discounted(plan.price, discount.percent);
    coupon = discount.coupon;
  }
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Basic " + btoa(env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET),
    },
    body: JSON.stringify({
      amount,
      currency: "INR",
      receipt: ("mc_" + readerId.slice(0, 8) + "_" + Date.now()).slice(0, 40),
      notes: { reader: readerId, plan: plan.id, ...(coupon ? { coupon } : {}) },
    }),
  }).catch(() => null);
  if (!response)
    return Response.json({ error: "Could not reach Razorpay. Please try again." }, { status: 502 });
  if (!response.ok) {
    // Razorpay's own reason (never contains secrets), e.g. "Authentication failed".
    const detail = (await response.json().catch(() => ({}))) as {
      error?: { code?: string; description?: string };
    };
    console.error("Razorpay order failed", response.status, detail.error);
    return Response.json(
      {
        error:
          "Could not start the payment (Razorpay: " +
          (detail.error?.description || "HTTP " + response.status) +
          ").",
      },
      { status: 502 },
    );
  }
  const order = (await response.json()) as { id: string; amount: number; currency: string };
  if (order.amount !== amount)
    return Response.json({ error: "Payment amount mismatch." }, { status: 502 });
  await getDb().insert(payments).values({
    id: order.id,
    readerId,
    plan: plan.id,
    amount,
    currency: "INR",
    status: "created",
    coupon,
    createdAt: new Date().toISOString(),
  });
  return Response.json({
    keyId: env.RAZORPAY_KEY_ID,
    orderId: order.id,
    amount,
    currency: "INR",
    plan: plan.label,
    name: viewer.name,
    email: viewer.email,
  });
}
