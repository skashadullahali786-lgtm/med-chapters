import {
  emailKinds,
  readerSecret,
  setEmail,
  validUnsubscribe,
  type EmailKind,
} from "@/lib/reader-settings";

/**
 * Turns off one kind of reminder email from a signed link. Mail apps call it directly
 * ("List-Unsubscribe-Post: One-Click"); the /unsubscribe page posts here from its button.
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const readerId = url.searchParams.get("r") ?? "";
  const kind = url.searchParams.get("k") ?? "";
  const token = url.searchParams.get("t") ?? "";
  const secret = readerSecret();
  if (!secret || !(await validUnsubscribe(secret, readerId, kind, token)))
    return Response.json({ error: "This link is not valid." }, { status: 400 });
  await setEmail(readerId, kind as EmailKind, false);
  return Response.json({ ok: true, kind: emailKinds[kind as EmailKind] });
}
