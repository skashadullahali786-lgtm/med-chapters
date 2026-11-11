import { z } from "zod";
import { getViewer } from "@/app/viewer";
import { emailKinds, setEmail, settingsFor, type EmailKind } from "@/lib/reader-settings";

const noStore = { "Cache-Control": "private, no-store" };
const readerId = (id?: string) => (id?.startsWith("reader:") ? id.slice(7) : null);

/** The signed-in reader's email reminder choices. */
export async function GET() {
  const id = readerId((await getViewer()).id);
  if (!id) return Response.json({ error: "Sign in required" }, { status: 401 });
  const settings = await settingsFor(id);
  return Response.json(
    {
      daily: !!settings.emailDaily,
      weekly: !!settings.emailWeekly,
      renewal: !!settings.emailRenewal,
    },
    { headers: noStore },
  );
}

const input = z.object({
  kind: z.enum(Object.keys(emailKinds) as [EmailKind, ...EmailKind[]]),
  on: z.boolean(),
});

export async function PUT(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return new Response("Forbidden", { status: 403 });
  const id = readerId((await getViewer()).id);
  if (!id) return Response.json({ error: "Sign in required" }, { status: 401 });
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid setting" }, { status: 400 });
  await setEmail(id, parsed.data.kind, parsed.data.on);
  return Response.json({ ok: true }, { headers: noStore });
}
