"use client";

import { createContext, useCallback, useContext, useState, useSyncExternalStore } from "react";
import type { FormEvent, ReactNode } from "react";

const SESSION_KEY = "nexova.backoffice.access_token";
const SessionContext = createContext<{ request: typeof fetch; logout: () => void } | null>(null);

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

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("Session provider is missing");
  return session;
}

export default function AuthGate({ children, apiBase = "/api" }: { children: ReactNode; apiBase?: string }) {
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
    const response = await fetch(input, { ...init, headers });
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
      setError(reason instanceof Error ? reason.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  if (token) return <SessionContext.Provider value={{ request, logout: () => { clearSession(); setError(""); } }}>
    <div style={{ padding: 12, textAlign: "right" }}><button onClick={() => { clearSession(); setError(""); }}>Sign out</button></div>
    {children}
  </SessionContext.Provider>;

  return <main style={{ maxWidth: 420, margin: "64px auto", padding: 24, fontFamily: "system-ui" }}>
    <h1>{register ? "Create a Nexova account" : "Sign in to Nexova"}</h1>
    <form onSubmit={submit} style={{ display: "grid", gap: 16 }}>
      <label>Email<input name="email" type="email" autoComplete="username" required style={{ display: "block", width: "100%" }} /></label>
      <label>Password<input name="password" type="password" autoComplete={register ? "new-password" : "current-password"} minLength={register ? 8 : undefined} required style={{ display: "block", width: "100%" }} /></label>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>{busy ? "Please wait…" : register ? "Create account" : "Sign in"}</button>
      <button type="button" disabled={busy} onClick={() => { setRegister(!register); setError(""); }}>{register ? "Use an existing account" : "Create an account"}</button>
    </form>
  </main>;
}
