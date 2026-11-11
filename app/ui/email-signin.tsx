"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, User } from "lucide-react";

type Mode = "signin" | "signup" | "code" | "forgot" | "reset";

const divider: Record<Mode, string> = {
  signin: "Secure login",
  signup: "Create account",
  code: "Check your email",
  forgot: "Reset password",
  reset: "Set a new password",
};

function Field({
  label,
  icon,
  children,
  after,
}: {
  label: string;
  icon: ReactNode;
  children: ReactNode;
  after?: ReactNode;
}) {
  return (
    <label className="auth-field">
      <span className="auth-label">{label}</span>
      <span className="auth-input">
        {icon}
        {children}
        {after}
      </span>
    </label>
  );
}

/** Sign in / Join Now card: Google, then email and password with an emailed code to confirm. */
export default function EmailSignIn({
  returnTo,
  googleHref,
  emailEnabled,
}: {
  returnTo: string;
  googleHref?: string;
  emailEnabled: boolean;
}) {
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  function go(next: Mode) {
    setMode(next);
    setError("");
    setNote("");
    setCode("");
    setPassword("");
  }

  async function send(body: object) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
        signedIn?: boolean;
      };
      if (!response.ok) throw new Error(result.error || "Something went wrong. Please try again.");
      if (result.signedIn) window.location.assign(returnTo);
      return result;
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (mode === "signin") await send({ action: "signin", email, password });
    else if (mode === "signup") {
      if (await send({ action: "signup", name, email, password })) {
        setMode("code");
        setNote(`We sent a 6-digit code to ${email}.`);
      }
    } else if (mode === "code") await send({ action: "verify", email, code });
    else if (mode === "forgot") {
      if (await send({ action: "forgot", email })) {
        setMode("reset");
        setNote(`If ${email} has an account, a 6-digit code is on its way.`);
      }
    } else await send({ action: "verify", email, code, password });
  }

  async function resend() {
    const result = await send(
      mode === "code" ? { action: "signup", name, email, password } : { action: "forgot", email },
    );
    if (result) setNote("A new code is on its way.");
  }

  const passwordField = (label: string, autoComplete: string) => (
    <Field
      label={label}
      icon={<Lock size={17} aria-hidden="true" />}
      after={
        <button
          type="button"
          className="auth-eye"
          aria-label={show ? "Hide password" : "Show password"}
          onClick={() => setShow(!show)}
        >
          {show ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
        </button>
      }
    >
      <input
        type={show ? "text" : "password"}
        autoComplete={autoComplete}
        placeholder="••••••••"
        required
        maxLength={128}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
    </Field>
  );
  const codeField = (
    <Field label="6-digit code" icon={<KeyRound size={17} aria-hidden="true" />}>
      <input
        className="auth-code"
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="000000"
        maxLength={6}
        required
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
      />
    </Field>
  );

  return (
    <div className="auth-body">
      {googleHref && (mode === "signin" || mode === "signup") && (
        <a className="auth-google" href={googleHref}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path
              fill="#FFC107"
              d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z"
            />
            <path
              fill="#FF3D00"
              d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
            />
            <path
              fill="#4CAF50"
              d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
            />
            <path
              fill="#1976D2"
              d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.3-.4-3.5z"
            />
          </svg>
          Continue with Google
        </a>
      )}
      {emailEnabled && (
        <form className="auth-form" onSubmit={submit} noValidate>
          <p className="auth-divider">
            <span>{divider[mode]}</span>
          </p>
          {note && (
            <p className="auth-note" role="status">
              {note}
            </p>
          )}
          {mode === "signup" && (
            <Field label="Full name" icon={<User size={17} aria-hidden="true" />}>
              <input
                autoComplete="name"
                placeholder="Dr. Your Name"
                maxLength={120}
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
          )}
          {(mode === "signin" || mode === "signup" || mode === "forgot") && (
            <Field label="Email" icon={<Mail size={17} aria-hidden="true" />}>
              <input
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="your@email.com"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
          )}
          {(mode === "code" || mode === "reset") && codeField}
          {mode === "signin" && passwordField("Password", "current-password")}
          {mode === "signup" && passwordField("Password", "new-password")}
          {mode === "reset" && passwordField("New password", "new-password")}
          {(mode === "signup" || mode === "reset") && (
            <small className="auth-hint">At least 8 characters, with a letter and a number.</small>
          )}
          {mode === "signin" && (
            <button type="button" className="auth-link auth-forgot" onClick={() => go("forgot")}>
              Forgot password?
            </button>
          )}
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <button className="auth-submit" type="submit" disabled={busy}>
            {busy
              ? "Please wait…"
              : {
                  signin: "Sign In",
                  signup: "Create Account",
                  code: "Confirm",
                  forgot: "Send code",
                  reset: "Save and sign in",
                }[mode]}
            {!busy && <ArrowRight size={17} aria-hidden="true" />}
          </button>
          <p className="auth-switch">
            {mode === "signin" ? (
              <>
                New to Med Chapters?{" "}
                <button type="button" className="auth-link" onClick={() => go("signup")}>
                  Join Now
                </button>
              </>
            ) : mode === "signup" ? (
              <>
                Already have an account?{" "}
                <button type="button" className="auth-link" onClick={() => go("signin")}>
                  Sign In
                </button>
              </>
            ) : (
              <>
                {(mode === "code" || mode === "reset") && (
                  <>
                    <button type="button" className="auth-link" onClick={resend} disabled={busy}>
                      Send a new code
                    </button>
                    {" · "}
                  </>
                )}
                <button type="button" className="auth-link" onClick={() => go("signin")}>
                  Back to sign in
                </button>
              </>
            )}
          </p>
        </form>
      )}
    </div>
  );
}
