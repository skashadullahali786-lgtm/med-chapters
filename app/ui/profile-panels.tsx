"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, KeyRound, Pencil, RotateCcw, Trash2 } from "lucide-react";

async function call(url: string, method: string, body: object) {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(result.error || "Something went wrong. Please try again.");
  return result;
}

/** Name on the account, editable in place. */
export function ProfileName({ initial }: { initial: string }) {
  const router = useRouter();
  const [name, setName] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  if (!editing)
    return (
      <p className="profile-name">
        <strong>{name}</strong>
        <button type="button" className="text-button" onClick={() => setEditing(true)}>
          <Pencil size={14} aria-hidden="true" /> Edit
        </button>
      </p>
    );
  return (
    <form
      className="profile-inline"
      onSubmit={async (event) => {
        event.preventDefault();
        try {
          await call("/api/profile", "PUT", { name });
          setEditing(false);
          setError("");
          router.refresh();
        } catch (problem) {
          setError((problem as Error).message);
        }
      }}
    >
      <input
        aria-label="Your name"
        value={name}
        maxLength={120}
        autoFocus
        onChange={(event) => setName(event.target.value)}
      />
      <button className="primary">Save</button>
      <button type="button" className="secondary" onClick={() => setEditing(false)}>
        Cancel
      </button>
      {error && <span className="auth-error">{error}</span>}
    </form>
  );
}

type Step = "idle" | "change" | "set" | "code" | "reset-code";

/**
 * Password: change it (with the current one), reset it by emailed code, or, for Google
 * accounts, add one so email sign-in also works.
 */
export function PasswordPanel({
  email,
  name,
  hasPassword,
  emailReady,
}: {
  email: string;
  name: string;
  hasPassword: boolean;
  emailReady: boolean;
}) {
  const [step, setStep] = useState<Step>("idle");
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const reset = (next: Step) => {
    setStep(next);
    setCurrent("");
    setPassword("");
    setConfirm("");
    setCode("");
    setError("");
  };

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if ((step === "change" || step === "set" || step === "reset-code") && password !== confirm) {
      setError("The two new passwords do not match.");
      return;
    }
    await run(async () => {
      if (step === "change") {
        await call("/api/account", "POST", { action: "change", email, current, password });
        reset("idle");
        setDone("Password changed.");
      } else if (step === "set") {
        await call("/api/account", "POST", { action: "signup", name, email, password });
        setStep("code");
        setDone("");
      } else if (step === "code") {
        await call("/api/account", "POST", { action: "verify", email, code });
        reset("idle");
        setDone("Password added. You can now sign in with your email and password too.");
        location.reload();
      } else if (step === "reset-code") {
        await call("/api/account", "POST", { action: "verify", email, code, password });
        reset("idle");
        setDone("New password saved.");
      }
    });
  }

  if (!emailReady)
    return (
      <p className="muted">
        You sign in with Google, so there is no password to manage here. Your Google account’s own
        security settings protect it.
      </p>
    );

  const field = (
    label: string,
    value: string,
    set: (value: string) => void,
    autoComplete: string,
  ) => (
    <label>
      {label}
      <input
        type="password"
        autoComplete={autoComplete}
        required
        maxLength={128}
        value={value}
        onChange={(event) => set(event.target.value)}
      />
    </label>
  );

  return (
    <div className="password-panel">
      {done && (
        <p className="auth-note" role="status">
          <Check size={15} aria-hidden="true" /> {done}
        </p>
      )}
      {step === "idle" ? (
        <div className="profile-actions">
          {hasPassword ? (
            <>
              <button type="button" className="secondary" onClick={() => reset("change")}>
                <KeyRound size={15} aria-hidden="true" /> Change password
              </button>
              <button
                type="button"
                className="text-button"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await call("/api/account", "POST", { action: "forgot", email });
                    reset("reset-code");
                    setDone(`A 6-digit code was sent to ${email}.`);
                  })
                }
              >
                Forgot it? Reset by email
              </button>
            </>
          ) : (
            <>
              <p className="muted">
                You sign in with Google. Add a password to also sign in with your email.
              </p>
              <button type="button" className="secondary" onClick={() => reset("set")}>
                <KeyRound size={15} aria-hidden="true" /> Add a password
              </button>
            </>
          )}
        </div>
      ) : (
        <form className="password-form" onSubmit={submit}>
          {step === "change" && field("Current password", current, setCurrent, "current-password")}
          {(step === "code" || step === "reset-code") && (
            <label>
              6-digit code from your email
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              />
            </label>
          )}
          {step !== "code" && (
            <>
              {field("New password", password, setPassword, "new-password")}
              {field("Repeat new password", confirm, setConfirm, "new-password")}
              <small className="muted">At least 8 characters, with a letter and a number.</small>
            </>
          )}
          {step === "code" && (
            <p className="muted">We sent a 6-digit code to {email} to confirm it is yours.</p>
          )}
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <div className="profile-actions">
            <button className="primary" disabled={busy}>
              {busy ? "Please wait…" : step === "code" ? "Confirm" : "Save password"}
            </button>
            <button type="button" className="secondary" onClick={() => reset("idle")}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {step === "idle" && error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Permanently delete the account after typing the email to confirm. */
export function DeleteAccount({ email, premium }: { email: string; premium: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!open)
    return (
      <button type="button" className="danger-link" onClick={() => setOpen(true)}>
        <Trash2 size={15} aria-hidden="true" /> Delete my account
      </button>
    );
  return (
    <form
      className="delete-account"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        try {
          await call("/api/profile", "DELETE", { confirm: typed });
          router.push("/");
          router.refresh();
        } catch (problem) {
          setError((problem as Error).message);
          setBusy(false);
        }
      }}
    >
      <p>
        This permanently deletes your progress, answers, flashcards, notes and settings. It cannot
        be undone.
        {premium && " Your remaining Premium time will be lost and is not refunded."} Payment
        records are kept for accounts.
      </p>
      <label>
        Type <strong>{email}</strong> to confirm
        <input value={typed} onChange={(event) => setTyped(event.target.value)} />
      </label>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <div className="profile-actions">
        <button
          className="danger"
          disabled={busy || typed.trim().toLowerCase() !== email.toLowerCase()}
        >
          {busy ? "Deleting…" : "Delete permanently"}
        </button>
        <button type="button" className="secondary" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

const resets = [
  {
    part: "questions",
    title: "Question bank",
    detail:
      "Clears your answers, wrong-answer list, mock-test history, flagged questions and daily streak. Every question becomes untried again.",
  },
  {
    part: "reading",
    title: "Reading progress",
    detail: "Clears the “done” marks and saved chapters. Your notes and highlights stay.",
  },
  {
    part: "flashcards",
    title: "Flashcard schedule",
    detail: "Keeps your cards but makes every one new and due today, to start revision afresh.",
  },
] as const;

/** Reset one part of the reader's progress, after a second tap to confirm. */
export function ResetProgress() {
  const router = useRouter();
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <div className="reset-list">
      {resets.map((item) => (
        <div key={item.part} className="reset-item">
          <div>
            <strong>{item.title}</strong>
            <span className="muted">{item.detail}</span>
          </div>
          {asking === item.part ? (
            <div className="profile-actions">
              <button
                type="button"
                className="danger"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await call("/api/profile/reset", "POST", { part: item.part });
                    setMessage(item.title + " reset.");
                    router.refresh();
                  } catch (problem) {
                    setMessage((problem as Error).message);
                  } finally {
                    setBusy(false);
                    setAsking(null);
                  }
                }}
              >
                {busy ? "Resetting…" : "Yes, reset"}
              </button>
              <button type="button" className="secondary" onClick={() => setAsking(null)}>
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setMessage("");
                setAsking(item.part);
              }}
            >
              <RotateCcw size={15} aria-hidden="true" /> Reset
            </button>
          )}
        </div>
      ))}
      {message && (
        <p className="auth-note" role="status">
          {message}
        </p>
      )}
      <p className="muted">
        Grand-test results stay on the weekly leaderboards. Resets cannot be undone.
      </p>
    </div>
  );
}
