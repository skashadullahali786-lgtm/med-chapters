import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { coupons } from "@/db/schema";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { normalCode } from "@/lib/pricing";

const noStore = { "Cache-Control": "private, no-store" };
const sameOrigin = (req: Request) => req.headers.get("origin") === new URL(req.url).origin;

/** Editors only: every coupon, newest first. */
export async function GET() {
  if (!(await getChatGPTUser())) return new Response("Unauthorized", { status: 401 });
  return Response.json(await getDb().select().from(coupons).orderBy(desc(coupons.createdAt)), {
    headers: noStore,
  });
}

const create = z.object({
  code: z.string().min(3).max(24),
  percent: z.number().int().min(1).max(90),
  maxUses: z.number().int().min(1).max(100000).nullable().optional(),
  expires: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  note: z.string().max(200).optional(),
});

/** Editors only: create a coupon. */
export async function POST(req: Request) {
  if (!(await getChatGPTUser())) return new Response("Unauthorized", { status: 401 });
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  const parsed = create.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "Check the code, percent (1–90) and limits." }, { status: 400 });
  const code = normalCode(parsed.data.code);
  if (code.length < 3 || code.startsWith("MC"))
    return Response.json(
      { error: "Use at least 3 letters or numbers, not starting with MC (kept for referrals)." },
      { status: 400 },
    );
  const db = getDb();
  if ((await db.select().from(coupons).where(eq(coupons.code, code))).length)
    return Response.json({ error: "That code already exists." }, { status: 409 });
  await db.insert(coupons).values({
    code,
    percent: parsed.data.percent,
    maxUses: parsed.data.maxUses ?? null,
    expiresAt: parsed.data.expires
      ? new Date(parsed.data.expires + "T23:59:59.000+05:30").toISOString()
      : null,
    note: parsed.data.note?.trim() ?? "",
    createdAt: new Date().toISOString(),
  });
  return Response.json({ ok: true, code }, { headers: noStore });
}

/** Editors only: turn a coupon on or off. */
export async function PATCH(req: Request) {
  if (!(await getChatGPTUser())) return new Response("Unauthorized", { status: 401 });
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  const parsed = z
    .object({ code: z.string().max(24), active: z.boolean() })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  await getDb()
    .update(coupons)
    .set({ active: parsed.data.active ? 1 : 0 })
    .where(eq(coupons.code, normalCode(parsed.data.code)));
  return Response.json({ ok: true }, { headers: noStore });
}
