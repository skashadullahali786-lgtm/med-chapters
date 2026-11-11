import { desc, eq, inArray, like, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { payments, readers } from "@/db/schema";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { extendPremium } from "@/lib/razorpay";

const noStore = { "Cache-Control": "private, no-store" };
const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("grant"),
    readerId: z.string().min(1).max(200),
    months: z.number().int().min(1).max(60).optional(),
    until: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
  }),
  z.object({ action: z.literal("cancel"), readerId: z.string().min(1).max(200) }),
]);

/** Editors only: find readers by email or name, newest first, with their payments. */
export async function GET(req: Request) {
  if (!(await getChatGPTUser())) return new Response("Unauthorized", { status: 401 });
  const query = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 100);
  const db = getDb();
  const pattern = "%" + query.replace(/[%_]/g, "") + "%";
  const rows = await db
    .select()
    .from(readers)
    .where(query ? or(like(readers.email, pattern), like(readers.name, pattern)) : undefined)
    .orderBy(desc(readers.lastSeenAt))
    .limit(50);
  const history = rows.length
    ? await db
        .select()
        .from(payments)
        .where(
          inArray(
            payments.readerId,
            rows.map((row) => row.id),
          ),
        )
        .orderBy(desc(payments.createdAt))
    : [];
  return Response.json(
    rows.map((row) => ({
      ...row,
      payments: history
        .filter((item) => item.readerId === row.id && item.status !== "created")
        .slice(0, 10),
    })),
    { headers: noStore },
  );
}

/** Editors only: give Premium for some months (or until a date), or cancel it now. */
export async function POST(req: Request) {
  const editor = await getChatGPTUser();
  if (!editor) return new Response("Unauthorized", { status: 401 });
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  try {
    const input = schema.parse(JSON.parse((await req.text()).slice(0, 2000)));
    const db = getDb();
    const reader = (await db.select().from(readers).where(eq(readers.id, input.readerId)))[0];
    if (!reader) return Response.json({ error: "Reader not found" }, { status: 404 });
    const now = new Date();
    if (input.action === "cancel") {
      await db
        .update(readers)
        .set({ plan: "free", premiumUntil: null })
        .where(eq(readers.id, reader.id));
      return Response.json({ ok: true, plan: "free", premiumUntil: null });
    }
    let premiumUntil: string;
    if (input.until) {
      const end = new Date(input.until + "T23:59:59.000+05:30");
      if (!(end.getTime() > now.getTime()))
        return Response.json({ error: "Pick a date in the future" }, { status: 400 });
      premiumUntil = end.toISOString();
    } else if (input.months) {
      const active = reader.plan === "premium" ? reader.premiumUntil : null;
      premiumUntil = extendPremium(active, input.months, now);
    } else return Response.json({ error: "Choose months or a date" }, { status: 400 });
    await db
      .update(readers)
      .set({ plan: "premium", premiumUntil })
      .where(eq(readers.id, reader.id));
    // A zero-amount row keeps a record of who was given Premium by hand.
    await db.insert(payments).values({
      id: "manual_" + crypto.randomUUID(),
      readerId: reader.id,
      plan: "manual",
      amount: 0,
      status: "manual",
      paymentId: editor.email || editor.userId,
      createdAt: now.toISOString(),
      paidAt: now.toISOString(),
    });
    return Response.json({ ok: true, plan: "premium", premiumUntil });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Invalid request" },
      { status: 400 },
    );
  }
}
