import { getViewer } from "@/app/viewer";
import { premiumPlans } from "@/lib/plans";
import { discountFor, discounted } from "@/lib/pricing";

/** Checks a coupon or referral code and returns the discounted price of each plan. */
export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return Response.json({ error: "Invalid origin" }, { status: 403 });
  const viewer = await getViewer();
  if (viewer.kind !== "reader" || !viewer.id)
    return Response.json({ error: "Sign in to use a code." }, { status: 401 });
  const input = (await req.json().catch(() => null)) as { code?: unknown } | null;
  const result = await discountFor(
    typeof input?.code === "string" ? input.code : "",
    viewer.id.replace(/^reader:/, ""),
  );
  if ("error" in result) return Response.json(result, { status: 400 });
  return Response.json({
    percent: result.percent,
    label: result.label,
    prices: Object.fromEntries(
      premiumPlans.map((plan) => [plan.id, discounted(plan.price, result.percent) / 100]),
    ),
  });
}
