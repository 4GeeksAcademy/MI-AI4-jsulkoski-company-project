"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";

export default function ForgotPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true);
    setMessage("");
    setError("");
    const form = new FormData(formElement);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email") }),
      });
      if (!response.ok) throw new Error("We could not process the request. Please try again.");
      setMessage("If that address is registered, you’ll receive a reset link shortly.");
      formElement.reset();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to request a reset link.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-page"><section className="auth-card" aria-labelledby="auth-title">
    <Link className="auth-brand" href="/">Nexova <span>Back office</span></Link>
    <h1 id="auth-title">Forgot your password?</h1>
    <p className="auth-intro">Enter your account email and, if it is registered, we’ll send you a reset link.</p>
    {message && <p className="success auth-message" role="status">{message}</p>}
    {error && <p className="error auth-message" role="alert">{error}</p>}
    <form onSubmit={submit} className="auth-form">
      <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      <button className="button" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
    </form>
    <Link className="auth-forgot" href="/">Back to sign in</Link>
  </section></main>;
}