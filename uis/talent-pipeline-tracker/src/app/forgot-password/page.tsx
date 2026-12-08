"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { requestPasswordReset } from "@/lib/auth";

export default function ForgotPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();

    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We could not process the request. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Nexova Talent Pipeline">
          <span className="brand-mark" aria-hidden="true">N</span>
          <span><span className="brand-name">nexova</span><span className="brand-caption">People &amp; Talent</span></span>
        </Link>
      </header>
      <section className="form-card" aria-labelledby="forgot-password-title">
        <p className="eyebrow">People &amp; Talent · Account recovery</p>
        <h1 id="forgot-password-title">Forgot your password?</h1>
        <p className="form-hint">Enter your account email and, if it is registered, we’ll send you a reset link.</p>

        {sent ? (
          <div className="state-card state-success" role="status">
            If that address is registered, you’ll receive a password reset link shortly.
          </div>
        ) : (
          <>
            {error && <div className="state-card state-error" role="alert">{error}</div>}
            <form onSubmit={submit}>
              <div className="form-field">
                <label htmlFor="recovery-email">Email</label>
                <input
                  className="control"
                  id="recovery-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  required
                />
              </div>
              <div className="form-actions">
                <button className="button button-primary" type="submit" disabled={busy}>
                  {busy ? "Please wait…" : "Send reset link"}
                </button>
                <Link className="button button-secondary" href="/login">Back to sign in</Link>
              </div>
            </form>
          </>
        )}
        {sent && <p className="form-actions"><Link className="button button-secondary" href="/login">Back to sign in</Link></p>}
      </section>
    </main>
  );
}