"use client";

import { createContext, useContext } from "react";

export type BackofficeSession = { request: typeof fetch; logout: () => void };

export const SessionContext = createContext<BackofficeSession | null>(null);

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("Session provider is missing");
  return session;
}