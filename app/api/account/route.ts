import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { readerPasswords, readers } from "@/db/schema";
import { getViewer, sessionSecret } from "@/app/viewer";
import { upsertReader } from "@/lib/reader-accounts";
import { cookieHeader, readerCookie, sessionDays, signSession } from "@/lib/reader-session";
import { mailReady, sendMail } from "@/lib/mail";
import { brandName } from "@/lib/brand";
import {
  codeHash,
  codeMinutes,
  hashPassword,
  lockMinutes,
  maxCodeAttempts,
  maxFailedLogins,
  newCode,
  normalEmail,
  passwordProblem,
  sameHash,
  verifyPassword,
} from "@/lib/passwords";

const text = (max: number) => z.string().max(max);
const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("signup"),
    name: text(120),
    email: text(254),
    password: text(200),
  }),
  z.object({ action: z.literal("signin"), email: text(254), password: text(200) }),
  z.object({
    action: z.literal("change"),
    email: text(254),
    current: text(200),
    password: text(200),
  }),
  z.object({ action: z.literal("forgot"), email: text(254) }),
  z.object({
    action: z.literal("verify"),
    email: text(254),
    code: z.string().regex(/^\d{6}$/),
    password: text(200).optional(),
  }),
]);

const noStore = { "Cache-Control": "private, no-store" };
const reply = (body: object, status = 200, headers: HeadersInit = {}) =>
  Response.json(body, { status, headers: { ...noStore, ...headers } });
const later = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

/** Emails a fresh 6-digit code: at most one a minute and five an hour per address. */
async function sendCode(secret: string, email: string, purpose: "signup" | "reset") {
  const db = getDb();
  const now = new Date();
  const row = (await db.select().from(readerPasswords).where(eq(readerPasswords.email, email)))[0];
  if (row?.lastCodeAt && now.getTime() - Date.parse(row.lastCodeAt) < 60_000)
    return "Please wait a minute before asking for another code.";
  const windowOpen =
    row?.codeWindowStart && now.getTime() - Date.parse(row.codeWindowStart) < 3_600_000;
  if (windowOpen && (row?.codesSent ?? 0) >= 5)
    return "Too many codes for this email. Please try again in an hour.";
  const code = newCode();
  const values = {
    codeHash: await codeHash(secret, email, code),
    codeExpires: later(codeMinutes),
    codeAttempts: 0,
    codesSent: windowOpen ? (row?.codesSent ?? 0) + 1 : 1,
    codeWindowStart: windowOpen ? row!.codeWindowStart : now.toISOString(),
    lastCodeAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  if (row) await db.update(readerPasswords).set(values).where(eq(readerPasswords.email, email));
  else await db.insert(readerPasswords).values({ email, ...values });
  const sent = await sendMail(
    email,
    `${code} is your ${brandName} code`,
    [
      purpose === "signup"
        ? `Your code to finish creating your ${brandName} account is:`
        : `Your code to set a new ${brandName} password is:`,
      "",
      code,
      "",
      `It works for ${codeMinutes} minutes. If you did not ask for it, you can ignore this email.`,
    ].join("\n"),
  );
  return sent ? null : "We could not send the email. Please try again later.";
}

async function signedIn(secret: string, readerId: string, req: Request) {
  const secure = new URL(req.url).protocol === "https:";
  return reply({ ok: true, signedIn: true }, 200, {
    "Set-Cookie": cookieHeader(readerCookie, await signSession(secret, readerId), {
      maxAge: sessionDays * 86400,
      secure,
    }),
  });
}

/** Reader email-and-password accounts: sign up, confirm the email, sign in, reset the password. */
export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return reply({ error: "Forbidden" }, 403);
  const secret = sessionSecret();
  if (!secret || (!mailReady() && !import.meta.env.DEV))
    return reply({ error: "Email sign-in is not available yet." }, 503);
  let input: z.infer<typeof schema>;
  try {
    input = schema.parse(JSON.parse((await req.text()).slice(0, 2000)));
  } catch {
    return reply({ error: "Please check the form and try again." }, 400);
  }
  const email = normalEmail(input.email);
  if (!email) return reply({ error: "Enter a valid email address." }, 400);
  const db = getDb();
  const row = (await db.select().from(readerPasswords).where(eq(readerPasswords.email, email)))[0];
  const now = new Date().toISOString();

  if (input.action === "signup") {
    const problem = passwordProblem(input.password);
    if (problem) return reply({ error: problem }, 400);
    // The password is only kept as "pending" until the code proves the email belongs to them.
    const pending = { pendingHash: await hashPassword(input.password), updatedAt: now };
    const name = input.name.trim().slice(0, 120);
    if (!name) return reply({ error: "Enter your name." }, 400);
    const details = {
      ...pending,
      pendingName: name,
    };
    if (row) await db.update(readerPasswords).set(details).where(eq(readerPasswords.email, email));
    else await db.insert(readerPasswords).values({ email, ...details });
    const error = await sendCode(secret, email, "signup");
    return error ? reply({ error }, 429) : reply({ ok: true, step: "code" });
  }

  if (input.action === "forgot") {
    const known =
      !!row?.hash || !!(await db.select().from(readers).where(eq(readers.email, email)))[0];
    // The same answer either way, so the form cannot be used to test which emails have accounts.
    if (known) {
      const error = await sendCode(secret, email, "reset");
      if (error?.startsWith("Please wait") || error?.startsWith("Too many"))
        return reply({ error }, 429);
    }
    return reply({ ok: true, step: "reset" });
  }

  if (input.action === "change") {
    // Signed-in readers only, for their own email, and only with the current password.
    const viewer = await getViewer();
    if (viewer.kind !== "reader" || viewer.email?.toLowerCase() !== email)
      return reply({ error: "Sign in again to change your password." }, 401);
    if (row?.lockedUntil && Date.parse(row.lockedUntil) > Date.now())
      return reply({ error: "Too many wrong tries. Wait 15 minutes or reset your password." }, 429);
    if (!(await verifyPassword(input.current, row?.hash))) {
      if (row)
        await db
          .update(readerPasswords)
          .set({
            failedLogins: row.failedLogins + 1 >= maxFailedLogins ? 0 : row.failedLogins + 1,
            lockedUntil:
              row.failedLogins + 1 >= maxFailedLogins ? later(lockMinutes) : row.lockedUntil,
            updatedAt: now,
          })
          .where(eq(readerPasswords.email, email));
      return reply({ error: "Your current password is not right." }, 401);
    }
    const problem = passwordProblem(input.password);
    if (problem) return reply({ error: problem }, 400);
    await db
      .update(readerPasswords)
      .set({
        hash: await hashPassword(input.password),
        failedLogins: 0,
        lockedUntil: null,
        updatedAt: now,
      })
      .where(eq(readerPasswords.email, email));
    return reply({ ok: true, changed: true });
  }

  if (input.action === "signin") {
    if (row?.lockedUntil && Date.parse(row.lockedUntil) > Date.now())
      return reply({ error: "Too many wrong tries. Wait 15 minutes or reset your password." }, 429);
    if (await verifyPassword(input.password, row?.hash)) {
      await db
        .update(readerPasswords)
        .set({ failedLogins: 0, lockedUntil: null, updatedAt: now })
        .where(eq(readerPasswords.email, email));
      const readerId = await upsertReader(email, "", "password");
      return signedIn(secret, readerId, req);
    }
    if (row) {
      const failed = row.failedLogins + 1;
      await db
        .update(readerPasswords)
        .set({
          failedLogins: failed >= maxFailedLogins ? 0 : failed,
          lockedUntil: failed >= maxFailedLogins ? later(lockMinutes) : row.lockedUntil,
          updatedAt: now,
        })
        .where(eq(readerPasswords.email, email));
    }
    return reply({ error: "That email and password do not match." }, 401);
  }

  // verify: the code from the email, plus a new password when resetting.
  if (!row?.codeHash || !row.codeExpires || Date.parse(row.codeExpires) < Date.now())
    return reply({ error: "That code has expired. Ask for a new one." }, 400);
  if (row.codeAttempts >= maxCodeAttempts)
    return reply({ error: "Too many wrong codes. Ask for a new one." }, 429);
  if (!sameHash(row.codeHash, await codeHash(secret, email, input.code))) {
    await db
      .update(readerPasswords)
      .set({ codeAttempts: row.codeAttempts + 1, updatedAt: now })
      .where(eq(readerPasswords.email, email));
    return reply({ error: "That code is not right. Check the email and try again." }, 400);
  }
  let hash = row.pendingHash;
  if (input.password !== undefined) {
    const problem = passwordProblem(input.password);
    if (problem) return reply({ error: problem }, 400);
    hash = await hashPassword(input.password);
  }
  if (!hash) return reply({ error: "Choose a password first." }, 400);
  await db
    .update(readerPasswords)
    .set({
      hash,
      pendingHash: null,
      codeHash: null,
      codeExpires: null,
      codeAttempts: 0,
      failedLogins: 0,
      lockedUntil: null,
      updatedAt: now,
    })
    .where(eq(readerPasswords.email, email));
  const readerId = await upsertReader(email, row.pendingName, "password");
  await db.update(readerPasswords).set({ pendingName: "" }).where(eq(readerPasswords.email, email));
  return signedIn(secret, readerId, req);
}
