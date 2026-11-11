import { env } from "cloudflare:workers";
import { and, count, eq, gte, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { attempts, cards, readerSettings, readers } from "@/db/schema";
import { brandName, siteUrl } from "./brand";
import { mailReady, sendMail } from "./mail";
import { readerSecret, settingsFor, unsubscribeUrl, type EmailKind } from "./reader-settings";

const dayMs = 86_400_000;
/** India date (YYYY-MM-DD) and weekday (0 = Sunday) for a moment. */
export function indiaDay(now: Date) {
  const shifted = new Date(now.getTime() + 5.5 * 3_600_000);
  return { date: shifted.toISOString().slice(0, 10), weekday: shifted.getUTCDay() };
}
const prettyDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "long",
  });

/** Resend's free plan sends 100 emails a day; stay under it unless MAIL_DAILY_LIMIT says more. */
function dailyLimit() {
  const value = Number(env.MAIL_DAILY_LIMIT);
  return Number.isInteger(value) && value > 0 ? value : 90;
}

async function send(
  secret: string,
  reader: { id: string; email: string; name: string },
  kind: EmailKind,
  subject: string,
  lines: string[],
) {
  const unsubscribe = await unsubscribeUrl(secret, reader.id, kind);
  const doctor = /^dr\.?\s+(\S+)/i.exec(reader.name.trim());
  const first = doctor ? "Dr " + doctor[1] : reader.name.trim().split(/\s+/)[0];
  const hello = first ? `Hi ${first},` : "Hi,";
  const text = [
    hello,
    "",
    ...lines,
    "",
    `— ${brandName}`,
    "",
    `Stop these emails: ${unsubscribe}`,
    `All email settings: ${siteUrl}/progress#email-settings`,
  ].join("\n");
  return sendMail(reader.email, subject, text, {
    "List-Unsubscribe": `<${unsubscribe}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  });
}

/**
 * Runs once a day (Worker cron, 08:00 India time): Premium renewal reminders first, then the
 * daily flashcard nudge, and on Sundays the weekly summary. Each email is sent at most once per
 * day (per expiry date for renewals), and only to readers who have not turned it off.
 */
export async function runReminders(now = new Date()) {
  const secret = readerSecret();
  // Locally, emails are printed to the server log instead of sent.
  if (!secret || (!mailReady() && !import.meta.env.DEV))
    return { sent: 0, skipped: "email not set up" };
  const db = getDb();
  const { date: today, weekday } = indiaDay(now);
  let budget = dailyLimit();
  let sent = 0;
  const everyone = await db.select().from(readers);
  const settingsRows = await db.select().from(readerSettings);
  const settings = new Map(settingsRows.map((row) => [row.readerId, row]));
  const options = async (id: string) => settings.get(id) ?? (await settingsFor(id));
  const mark = (id: string, values: Partial<typeof readerSettings.$inferInsert>) =>
    db
      .update(readerSettings)
      .set({ ...values, updatedAt: now.toISOString() })
      .where(eq(readerSettings.readerId, id));

  // 1. Premium ends within 5 days.
  for (const reader of everyone) {
    if (budget <= 0) break;
    if (reader.plan !== "premium" || !reader.premiumUntil) continue;
    const left = Date.parse(reader.premiumUntil) - now.getTime();
    if (left <= 0 || left > 5 * dayMs) continue;
    const mine = await options(reader.id);
    if (!mine.emailRenewal || mine.renewalSentFor === reader.premiumUntil) continue;
    const days = Math.max(1, Math.ceil(left / dayMs));
    if (
      await send(
        secret,
        reader,
        "renewal",
        `Your Premium ends in ${days} day${days === 1 ? "" : "s"}`,
        [
          `Your ${brandName} Premium ends on ${prettyDate(reader.premiumUntil)}.`,
          "Renew now to keep every practice question, clinical case, mock test and download.",
          "Renewing early adds the new months after your current end date, so you lose nothing.",
          "",
          `Renew: ${siteUrl}/premium`,
        ],
      )
    ) {
      budget--;
      sent++;
      await mark(reader.id, { renewalSentFor: reader.premiumUntil });
    }
  }

  // 2. Flashcards due today.
  for (const reader of everyone) {
    if (budget <= 0) break;
    const mine = await options(reader.id);
    if (!mine.emailDaily || mine.lastDailyAt?.slice(0, 10) === today) continue;
    const [due] = await db
      .select({ n: count() })
      .from(cards)
      .where(
        and(
          eq(cards.owner, "reader:" + reader.id),
          eq(cards.archived, 0),
          lte(cards.dueAt, now.toISOString()),
        ),
      );
    if (!due?.n) continue;
    if (
      await send(
        secret,
        reader,
        "daily",
        `${due.n} flashcard${due.n === 1 ? " is" : "s are"} due today`,
        [
          `You have ${due.n} flashcard${due.n === 1 ? "" : "s"} due for review.`,
          "A few minutes now keeps them in memory for the exam.",
          "",
          `Review now: ${siteUrl}/?view=revision`,
        ],
      )
    ) {
      budget--;
      sent++;
      await mark(reader.id, { lastDailyAt: today });
    }
  }

  // 3. Sunday: the week in numbers.
  if (weekday === 0) {
    const since = new Date(now.getTime() - 7 * dayMs).toISOString();
    for (const reader of everyone) {
      if (budget <= 0) break;
      const mine = await options(reader.id);
      if (!mine.emailWeekly || mine.lastWeeklyAt?.slice(0, 10) === today) continue;
      const owner = "reader:" + reader.id;
      const answered = await db
        .select({ correct: attempts.correct })
        .from(attempts)
        .where(and(eq(attempts.owner, owner), gte(attempts.createdAt, since)));
      const right = answered.filter((row) => row.correct).length;
      const [due] = await db
        .select({ n: count() })
        .from(cards)
        .where(
          and(eq(cards.owner, owner), eq(cards.archived, 0), lte(cards.dueAt, now.toISOString())),
        );
      const lines = answered.length
        ? [
            `This week you answered ${answered.length} question${answered.length === 1 ? "" : "s"} with ${Math.round((right / answered.length) * 100)}% correct.`,
            due?.n ? `${due.n} flashcard${due.n === 1 ? " is" : "s are"} waiting for review.` : "",
            "",
            `See your weak areas and full progress: ${siteUrl}/progress`,
          ]
        : [
            "You did not practise this week. Ten questions today is a good restart.",
            "",
            `Take a short test: ${siteUrl}/test`,
          ];
      if (
        await send(
          secret,
          reader,
          "weekly",
          "Your week on " + brandName,
          lines.filter((line, i, all) => line || all[i - 1]),
        )
      ) {
        budget--;
        sent++;
        await mark(reader.id, { lastWeeklyAt: today });
      }
    }
  }
  return { sent };
}
