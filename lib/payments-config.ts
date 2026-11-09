import { env } from "cloudflare:workers";

/** Payments open only when both Razorpay keys are configured on the Worker. */
export const paymentsEnabled = () => !!env.RAZORPAY_KEY_ID && !!env.RAZORPAY_KEY_SECRET;

/** True while using Razorpay test keys (no real money moves). */
export const paymentsTestMode = () => (env.RAZORPAY_KEY_ID ?? "").startsWith("rzp_test_");
