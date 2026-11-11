"use client";

import { useEffect, useState } from "react";
import { Crown, Search } from "lucide-react";
import { message, post, request } from "@/lib/client";
import Coupons from "./coupons";

type Payment = {
  id: string;
  plan: string;
  amount: number;
  status: string;
  paymentId: string | null;
  createdAt: string;
  paidAt: string | null;
};
type Member = {
  id: string;
  email: string;
  name: string;
  provider: string;
  plan: string;
  premiumUntil: string | null;
  createdAt: string;
  lastSeenAt: string;
  payments: Payment[];
};

const day = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";
const isPremium = (member: Member) =>
  member.plan === "premium" &&
  !!member.premiumUntil &&
  Date.parse(member.premiumUntil) > Date.now();

/** Editors: find a reader, give Premium or take it away (for example after a refund). */
export default function Members({ notify }: { notify: (text: string) => void }) {
  const [query, setQuery] = useState("");
  const [members, setMembers] = useState<Member[] | null>(null);
  const [busy, setBusy] = useState("");
  const [dates, setDates] = useState<Record<string, string>>({});

  async function load(q = query) {
    try {
      setMembers(await request<Member[]>("/api/members?q=" + encodeURIComponent(q.trim())));
    } catch (error) {
      notify(message(error));
    }
  }
  useEffect(() => {
    let live = true;
    request<Member[]>("/api/members?q=").then(
      (rows) => live && setMembers(rows),
      (error) => notify(message(error)),
    );
    return () => {
      live = false;
    };
    // Load once when the tab opens; later loads come from Search and after each change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function change(member: Member, body: Record<string, unknown>, done: string) {
    if (body.action === "cancel" && !window.confirm(`Cancel Premium for ${member.email} now?`))
      return;
    setBusy(member.id);
    try {
      await post("/api/members", { ...body, readerId: member.id });
      notify(done);
      await load();
    } catch (error) {
      notify(message(error));
    } finally {
      setBusy("");
    }
  }

  const premiumCount = members?.filter(isPremium).length ?? 0;
  return (
    <section aria-label="Members" className="members">
      <Coupons notify={notify} />
      <form
        className="members-search"
        onSubmit={(event) => {
          event.preventDefault();
          void load();
        }}
      >
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          placeholder="Search by email or name"
          aria-label="Search members"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button className="secondary" type="submit">
          Search
        </button>
      </form>
      {members && (
        <p className="muted members-count">
          {members.length === 50 ? "Latest 50" : members.length} reader
          {members.length === 1 ? "" : "s"} shown · {premiumCount} with Premium. Refunds made in
          Razorpay cancel Premium on their own.
        </p>
      )}
      {!members && <p role="status">Loading members…</p>}
      {members?.length === 0 && <p className="muted">No reader matches that search.</p>}
      <div className="member-list">
        {members?.map((member) => {
          const premium = isPremium(member);
          return (
            <article className="member" key={member.id}>
              <header>
                <span>
                  <strong>{member.name || member.email}</strong>
                  <span className="muted">
                    {member.email} · joined {day(member.createdAt)} · last seen{" "}
                    {day(member.lastSeenAt)}
                  </span>
                </span>
                <span className={premium ? "member-plan premium" : "member-plan"}>
                  {premium ? (
                    <>
                      <Crown size={13} aria-hidden="true" /> Premium until{" "}
                      {day(member.premiumUntil)}
                    </>
                  ) : (
                    "Free"
                  )}
                </span>
              </header>
              <div className="member-actions">
                <span className="muted">{premium ? "Add" : "Give Premium"}:</span>
                {[1, 6, 12].map((months) => (
                  <button
                    key={months}
                    className="secondary"
                    disabled={busy === member.id}
                    onClick={() =>
                      void change(
                        member,
                        { action: "grant", months },
                        `${member.email}: Premium added for ${months} month${months === 1 ? "" : "s"}.`,
                      )
                    }
                  >
                    {months === 12 ? "1 year" : `${months} month${months === 1 ? "" : "s"}`}
                  </button>
                ))}
                <label className="member-date">
                  <span className="muted">or until</span>
                  <input
                    type="date"
                    value={dates[member.id] ?? ""}
                    onChange={(event) => setDates({ ...dates, [member.id]: event.target.value })}
                  />
                </label>
                <button
                  className="secondary"
                  disabled={busy === member.id || !dates[member.id]}
                  onClick={() =>
                    void change(
                      member,
                      { action: "grant", until: dates[member.id] },
                      `${member.email}: Premium set until ${dates[member.id]}.`,
                    )
                  }
                >
                  Set date
                </button>
                {premium && (
                  <button
                    className="danger"
                    disabled={busy === member.id}
                    onClick={() =>
                      void change(
                        member,
                        { action: "cancel" },
                        `${member.email}: Premium cancelled.`,
                      )
                    }
                  >
                    Cancel Premium
                  </button>
                )}
              </div>
              {member.payments.length > 0 && (
                <details className="member-payments">
                  <summary>Payments ({member.payments.length})</summary>
                  <ul>
                    {member.payments.map((payment) => (
                      <li key={payment.id}>
                        {day(payment.paidAt || payment.createdAt)} ·{" "}
                        {payment.status === "manual"
                          ? `Given by ${payment.paymentId ?? "an editor"}`
                          : `${payment.plan} · ₹${payment.amount / 100} · ${payment.status}`}
                        {payment.status !== "manual" && payment.paymentId && (
                          <span className="muted"> · {payment.paymentId}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
