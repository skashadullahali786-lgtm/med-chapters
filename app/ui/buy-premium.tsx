"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { premiumPlans } from "@/lib/plans";

type CheckoutResult = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};
type RazorpayInstance = { open: () => void; on: (event: string, handler: () => void) => void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load the payment window."));
    document.body.appendChild(script);
  });
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

/** Plan cards with Razorpay Checkout (UPI, cards, netbanking). */
export default function BuyPremium({
  enabled,
  signedIn,
  testMode,
  active = false,
}: {
  enabled: boolean;
  signedIn: boolean;
  testMode: boolean;
  /** Already Premium: buying again extends the end date. */
  active?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function buy(planId: string) {
    if (!signedIn) {
      router.push("/signin?return_to=/premium");
      return;
    }
    setBusy(planId);
    setMessage("");
    try {
      await loadCheckout();
      const order = await postJson<{
        keyId: string;
        orderId: string;
        amount: number;
        currency: string;
        plan: string;
        name: string;
        email?: string;
      }>("/api/payments/order", { plan: planId });
      const checkout = new window.Razorpay!({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: "Med Chapters",
        description: "Premium · " + order.plan,
        image: "/icon-192.png",
        prefill: { name: order.name, email: order.email },
        theme: { color: "#32634c" },
        handler: async (result: CheckoutResult) => {
          setMessage("Confirming your payment…");
          try {
            await postJson("/api/payments/verify", result);
            setMessage("Payment received. Premium is active. Thank you!");
            router.refresh();
            setBusy(null);
          } catch (error) {
            setMessage(
              (error as Error).message +
                " If money was taken, Premium will activate within a few minutes; otherwise contact us.",
            );
          }
        },
        modal: { ondismiss: () => setBusy(null) },
      });
      checkout.on("payment.failed", () =>
        setMessage("The payment did not go through. No money was taken; please try again."),
      );
      checkout.open();
    } catch (error) {
      setMessage((error as Error).message);
      setBusy(null);
    }
  }

  return (
    <>
      <div className="plan-grid">
        {premiumPlans.map((plan) => (
          <div key={plan.id} className={"plan" + ("best" in plan && plan.best ? " best" : "")}>
            {"best" in plan && plan.best && (
              <span className="plan-tag">Most popular · best value</span>
            )}
            <h2>{plan.label}</h2>
            <p className="plan-price">₹{plan.price}</p>
            <p className="muted">
              {plan.months === 1 ? "per month" : `≈ ₹${Math.round(plan.price / plan.months)}/month`}
            </p>
            {enabled && (
              <button
                className={"best" in plan && plan.best ? "primary" : "secondary"}
                disabled={busy !== null}
                onClick={() => void buy(plan.id)}
              >
                {busy === plan.id
                  ? "Opening…"
                  : !signedIn
                    ? "Sign in to buy"
                    : active
                      ? "Extend"
                      : "Buy"}
              </button>
            )}
          </div>
        ))}
      </div>
      {enabled && (
        <p className="muted">
          One-time payment, no auto-renewal
          {active ? "; buying again adds time to your current pass" : ""}. UPI, cards and netbanking
          via Razorpay.
          {testMode && <strong> Test mode: no real money is charged.</strong>}
        </p>
      )}
      {message && (
        <p className="lock-notice premium" role="status">
          {message}
        </p>
      )}
    </>
  );
}
