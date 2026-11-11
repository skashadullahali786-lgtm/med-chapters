"use client";

import { useEffect, useState } from "react";
import { Copy, Gift, Mail } from "lucide-react";

type Emails = { daily: boolean; weekly: boolean; renewal: boolean };
const labels: Record<keyof Emails, [string, string]> = {
  daily: ["Daily flashcard reminder", "Only on days when cards are due"],
  weekly: ["Weekly progress summary", "Sunday morning: questions, accuracy, cards due"],
  renewal: ["Premium renewal reminder", "Five days before Premium ends"],
};

/** Email reminder switches and the reader's referral code, on the Progress page. */
export default function AccountSettings() {
  const [emails, setEmails] = useState<Emails | null>(null);
  const [referral, setReferral] = useState<{
    code: string;
    percent: number;
    rewards: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/email-settings")
      .then((response) => (response.ok ? (response.json() as Promise<Emails>) : null))
      .then(setEmails, () => setEmails(null));
    fetch("/api/referral")
      .then((response) =>
        response.ok
          ? (response.json() as Promise<{ code: string; percent: number; rewards: number }>)
          : null,
      )
      .then(setReferral, () => setReferral(null));
  }, []);

  async function toggle(kind: keyof Emails) {
    if (!emails) return;
    const on = !emails[kind];
    setEmails({ ...emails, [kind]: on });
    const response = await fetch("/api/email-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, on }),
    }).catch(() => null);
    if (!response?.ok) {
      setEmails({ ...emails, [kind]: !on });
      setError("Could not save. Please try again.");
    } else setError("");
  }

  const link = referral ? `https://medchapters.in/premium?code=${referral.code}` : "";
  return (
    <div className="account-settings">
      {referral && (
        <section className="referral-box" aria-labelledby="referral-title">
          <h2 id="referral-title">
            <Gift size={18} aria-hidden="true" /> Invite a friend
          </h2>
          <p className="muted">
            Your friend gets {referral.percent}% off their first Premium. You get 1 extra month free
            when they buy.
            {referral.rewards > 0 &&
              ` You have earned ${referral.rewards} free month${referral.rewards === 1 ? "" : "s"} so far.`}
          </p>
          <div className="referral-code">
            <strong>{referral.code}</strong>
            <button
              type="button"
              className="secondary"
              onClick={async () => {
                const share = `Use my code ${referral.code} for ${referral.percent}% off Med Chapters Premium: ${link}`;
                if (navigator.share) await navigator.share({ text: share }).catch(() => undefined);
                else {
                  await navigator.clipboard.writeText(share).catch(() => undefined);
                  setCopied(true);
                }
              }}
            >
              <Copy size={15} aria-hidden="true" /> {copied ? "Copied" : "Share"}
            </button>
          </div>
        </section>
      )}
      {emails && (
        <section className="email-settings" id="email-settings" aria-labelledby="email-title">
          <h2 id="email-title">
            <Mail size={18} aria-hidden="true" /> Email reminders
          </h2>
          {(Object.keys(labels) as (keyof Emails)[]).map((kind) => (
            <label key={kind} className="email-toggle">
              <span>
                <strong>{labels[kind][0]}</strong>
                <span className="muted">{labels[kind][1]}</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={emails[kind]}
                onChange={() => void toggle(kind)}
              />
            </label>
          ))}
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
