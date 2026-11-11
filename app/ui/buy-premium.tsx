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
  initialCode = "",
  trialDays = 0,
}: {
  enabled: boolean;
  signedIn: boolean;
  testMode: boolean;
  /** Already Premium: buying again extends the end date. */
  active?: boolean;
  /** From a shared link such as /premium?code=MCABC123. */
  initialCode?: string;
  /** Days of free trial this reader may start now (0 = not offered). */
  trialDays?: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [code, setCode] = useState(initialCode);
  const [deal, setDeal] = useState<{ label: string; prices: Record<string, number> } | null>(null);
  const [codeError, setCodeError] = useState("");

  async function applyCode() {
    if (!signedIn) {
      router.push("/signin?return_to=" + encodeURIComponent("/premium?code=" + code));
      return;
    }
    setCodeError("");
    try {
      setDeal(await postJson("/api/payments/coupon", { code }));
    } catch (error) {
      setDeal(null);
      setCodeError((error as Error).message);
    }
  }

  async function startTrial() {
    setBusy("trial");
    try {
      await postJson("/api/payments/trial", {});
      setMessage(`Your ${trialDays}-day Premium trial has started. Enjoy!`);
      router.refresh();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(null);
    }
  }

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
      }>("/api/payments/order", { plan: planId, ...(deal && code ? { code } : {}) });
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
      {trialDays > 0 && signedIn && !active && (
        <div className="trial-offer">
          <div>
            <strong>Try Premium free for {trialDays} days</strong>
            <span className="muted">
              No payment details needed. It simply ends after {trialDays} days.
            </span>
          </div>
          <button className="primary" disabled={busy !== null} onClick={() => void startTrial()}>
            {busy === "trial" ? "Starting…" : "Start free trial"}
          </button>
        </div>
      )}
      <div className="plan-grid">
        {premiumPlans.map((plan) => (
          <div key={plan.id} className={"plan" + ("best" in plan && plan.best ? " best" : "")}>
            {"best" in plan && plan.best && (
              <span className="plan-tag">Most popular · best value</span>
            )}
            <h2>{plan.label}</h2>
            <p className="plan-price">
              {deal ? (
                <>
                  <s className="muted">₹{plan.price}</s> ₹{deal.prices[plan.id]}
                </>
              ) : (
                <>₹{plan.price}</>
              )}
            </p>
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
        <form
          className="coupon-apply"
          onSubmit={(event) => {
            event.preventDefault();
            void applyCode();
          }}
        >
          <label>
            Coupon or referral code
            <input
              value={code}
              maxLength={24}
              placeholder="e.g. JR2026"
              onChange={(event) => {
                setCode(event.target.value);
                setDeal(null);
                setCodeError("");
              }}
            />
          </label>
          <button className="secondary" disabled={!code.trim()}>
            Apply
          </button>
          {deal && <span className="coupon-ok">{deal.label} applied</span>}
          {codeError && (
            <span className="auth-error" role="alert">
              {codeError}
            </span>
          )}
        </form>
      )}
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
