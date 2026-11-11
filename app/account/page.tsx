import { desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { CalendarDays, Crown, Mail, ReceiptText, ShieldCheck, UserRound } from "lucide-react";
import { getDb } from "@/db";
import { payments, readerPasswords, readers } from "@/db/schema";
import { brandName } from "@/lib/brand";
import { mailReady } from "@/lib/mail";
import { premiumPlans } from "@/lib/plans";
import { getViewer, summarize } from "@/app/viewer";
import SiteHeader from "@/app/ui/site-header";
import SiteFooter from "@/app/ui/site-footer";
import AccountSettings from "@/app/ui/account-settings";
import { DeleteAccount, PasswordPanel, ProfileName, ResetProgress } from "@/app/ui/profile-panels";
export const dynamic = "force-dynamic";
export const metadata = { title: `Profile & settings · ${brandName}`, robots: { index: false } };

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const planName = (id: string) =>
  id === "manual"
    ? "Given by Med Chapters"
    : (premiumPlans.find((plan) => plan.id === id)?.label ?? id);

/** The reader's own account: name, sign-in, password, Premium, payments, emails, deletion. */
export default async function AccountPage() {
  const viewer = await getViewer();
  if (viewer.kind !== "reader" || !viewer.id) redirect("/signin?return_to=%2Faccount");
  const id = viewer.id.replace(/^reader:/, "");
  const db = getDb();
  const [reader] = await db.select().from(readers).where(eq(readers.id, id));
  if (!reader) redirect("/signin?return_to=%2Faccount");
  const [login] = await db
    .select({ hash: readerPasswords.hash })
    .from(readerPasswords)
    .where(eq(readerPasswords.email, reader.email));
  const history = await db
    .select()
    .from(payments)
    .where(eq(payments.readerId, id))
    .orderBy(desc(payments.createdAt));
  const shown = history.filter((payment) => payment.status !== "created");
  const premium = viewer.tier === "premium";
  const hasPassword = !!login?.hash;
  return (
    <div className="app">
      <SiteHeader viewer={summarize(viewer)} />
      <main className="content profile-page" id="main">
        <h1>Profile &amp; settings</h1>

        <section className="profile-card" aria-labelledby="you-title">
          <h2 id="you-title">
            <UserRound size={18} aria-hidden="true" /> You
          </h2>
          <ProfileName initial={reader.name || reader.email.split("@")[0]} />
          <p className="profile-row">
            <Mail size={15} aria-hidden="true" /> {reader.email}
          </p>
          <p className="profile-row">
            <ShieldCheck size={15} aria-hidden="true" /> Signs in with{" "}
            {[
              reader.provider === "google" || !hasPassword ? "Google" : "",
              hasPassword ? "email and password" : "",
            ]
              .filter(Boolean)
              .join(" or ")}
          </p>
          <p className="profile-row">
            <CalendarDays size={15} aria-hidden="true" /> Member since {day(reader.createdAt)}
          </p>
        </section>

        <section className="profile-card" aria-labelledby="plan-title">
          <h2 id="plan-title">
            <Crown size={18} aria-hidden="true" /> Plan
          </h2>
          {premium && viewer.premiumUntil ? (
            <p>
              <strong>Premium</strong> until {day(viewer.premiumUntil)}.{" "}
              <a href="/premium">Extend</a> — new months are added after this date.
            </p>
          ) : (
            <p>
              <strong>Free plan.</strong> <a href="/premium">See Premium</a> for every question,
              case, mock test and download.
            </p>
          )}
          {shown.length > 0 && (
            <>
              <h3>
                <ReceiptText size={15} aria-hidden="true" /> Payments
              </h3>
              <table className="profile-payments">
                <tbody>
                  {shown.map((payment) => (
                    <tr key={payment.id}>
                      <td>{day(payment.paidAt ?? payment.createdAt)}</td>
                      <td>{planName(payment.plan)}</td>
                      <td>{payment.amount ? "₹" + payment.amount / 100 : "Free"}</td>
                      <td className="muted">
                        {payment.status === "paid"
                          ? "Paid"
                          : payment.status === "refunded"
                            ? "Refunded"
                            : payment.status === "manual"
                              ? "Added"
                              : payment.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="muted">Razorpay emails a receipt for each payment.</p>
            </>
          )}
        </section>

        <section className="profile-card" aria-labelledby="password-title">
          <h2 id="password-title">Password</h2>
          <PasswordPanel
            email={reader.email}
            name={reader.name}
            hasPassword={hasPassword}
            emailReady={mailReady() || import.meta.env.DEV}
          />
        </section>

        <AccountSettings />

        <section className="profile-card" aria-labelledby="reset-title">
          <h2 id="reset-title">Reset progress</h2>
          <ResetProgress />
        </section>

        <section className="profile-card profile-danger" aria-labelledby="delete-title">
          <h2 id="delete-title">Delete account</h2>
          <DeleteAccount email={reader.email} premium={premium} />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
