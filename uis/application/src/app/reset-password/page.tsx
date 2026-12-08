"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";

export default function ResetPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true);
    setError("");
    const form = new FormData(formElement);
    const newPassword = String(form.get("new_password"));
    if (newPassword !== String(form.get("confirm_password"))) {
      setError("The new passwords do not match.");
      setBusy(false);
      return;
    }
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      setError("This reset link is missing its token. Request a new link.");
      setBusy(false);
      return;
    }
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, new_password: newPassword }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof body.detail === "string" ? body.detail : "This reset link is invalid or expired.");
      setSuccess(true);
      formElement.reset();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to reset the password.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-page"><section className="auth-card" aria-labelledby="auth-title">
    <Link className="auth-brand" href="/">Nexova <span>Back office</span></Link>
    <h1 id="auth-title">Choose a new password</h1>
    <p className="auth-intro">Enter and confirm a new password for your back-office account.</p>
    {success ? <><p className="success auth-message" role="status">Your password has been reset successfully. You can now sign in.</p><Link className="button auth-submit-link" href="/">Go to sign in</Link></> : <>
      {error && <p className="error auth-message" role="alert">{error}</p>}
      <form onSubmit={submit} className="auth-form">
        <label>New password<input name="new_password" type="password" autoComplete="new-password" minLength={8} required /></label>
        <label>Confirm new password<input name="confirm_password" type="password" autoComplete="new-password" minLength={8} required /></label>
        <button className="button" disabled={busy}>{busy ? "Resetting…" : "Reset password"}</button>
      </form>
      <Link className="auth-forgot" href="/forgot-password">Request a new reset link</Link>
    </>}
  </section></main>;
}