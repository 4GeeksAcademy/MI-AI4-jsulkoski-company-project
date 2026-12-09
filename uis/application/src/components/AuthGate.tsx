"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import BackofficeShell from "@/components/BackofficeShell";
import { SessionContext } from "@/components/session-context";

const SESSION_KEY = "nexova.backoffice.access_token";

function subscribeToSession(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("nexova-session-change", onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("nexova-session-change", onStoreChange);
  };
}

function getStoredToken() {
  return window.localStorage.getItem(SESSION_KEY) ?? "";
}

function getServerToken() {
  return "";
}

function notifySessionChanged() {
  window.dispatchEvent(new Event("nexova-session-change"));
}

export default function AuthGate({ children, apiBase = "/api" }: { children: ReactNode; apiBase?: string }) {
  const pathname = usePathname();
  const token = useSyncExternalStore(subscribeToSession, getStoredToken, getServerToken);
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const clearSession = useCallback(() => {
    window.localStorage.removeItem(SESSION_KEY);
    notifySessionChanged();
  }, []);

  const request: typeof fetch = useCallback(async (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${token}`);
    let response: Response;
    try {
      response = await fetch(input, { ...init, headers });
    } catch {
      throw new Error("The service is temporarily unavailable. Check your connection and try again.");
    }
    if (response.status === 401) {
      clearSession();
      setError("Your session expired. Sign in again.");
    }
    return response;
  }, [clearSession, token]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    setBusy(true);
    setError("");
    try {
      if (register) {
        const created = await fetch(`${apiBase}/users`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        if (!created.ok) throw new Error(created.status === 409 ? "This email is already registered. Sign in instead." : "Registration failed. Check your email and use a password of at least 8 characters (maximum 72 bytes).");
      }
      const response = await fetch(`${apiBase}/auth/login`, {
        method: "POST", body: new URLSearchParams({ username: email, password }),
      });
      if (!response.ok) throw new Error("Sign-in failed. Check your email and password.");
      const accessToken = (await response.json()).access_token as string;
      window.localStorage.setItem(SESSION_KEY, accessToken);
      notifySessionChanged();
    } catch (reason) {
      setError(reason instanceof Error && !["Failed to fetch", "Load failed"].includes(reason.message)
        ? reason.message
        : "We could not complete sign-in. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const publicRecoveryRoute = pathname === "/forgot-password" || pathname === "/reset-password";
  if (publicRecoveryRoute) return <>{children}</>;

  if (token) return (
    <SessionContext.Provider value={{ request, logout: () => { clearSession(); setError(""); } }}>
      <BackofficeShell>{children}</BackofficeShell>
    </SessionContext.Provider>
  );

  return <main className="auth-page">
    <section className="auth-card" aria-labelledby="auth-title">
      <Link className="auth-brand" href="/">Nexova <span>Back office</span></Link>
      <h1 id="auth-title">{register ? "Create a Nexova account" : "Sign in to Nexova"}</h1>
      <p className="auth-intro">Access your shared People &amp; Operations workspace.</p>
      <form onSubmit={submit} className="auth-form">
        <label>Email<input name="email" type="email" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete={register ? "new-password" : "current-password"} minLength={register ? 8 : undefined} required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button" disabled={busy}>{busy ? "Please wait…" : register ? "Create account" : "Sign in"}</button>
      </form>
      {!register && <Link className="auth-forgot" href="/forgot-password">Forgot your password?</Link>}
      <button className="auth-switch" type="button" disabled={busy} onClick={() => { setRegister(!register); setError(""); }}>{register ? "Use an existing account" : "Create an account"}</button>
    </section>
  </main>;
}
