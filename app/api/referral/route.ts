import { getViewer } from "@/app/viewer";
import { referralCodeFor } from "@/lib/reader-settings";
import { referralPercent, referralRewards } from "@/lib/pricing";

/** The signed-in reader's referral code and how many free months it has earned. */
export async function GET() {
  const viewer = await getViewer();
  if (viewer.kind !== "reader" || !viewer.id)
    return Response.json({ error: "Sign in required" }, { status: 401 });
  const code = await referralCodeFor(viewer.id.replace(/^reader:/, ""));
  return Response.json(
    { code, percent: referralPercent, rewards: await referralRewards(code) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
