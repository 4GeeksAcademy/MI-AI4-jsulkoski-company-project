import type { Metadata } from "next";
import "./globals.css";
import AuthGate from "@/components/AuthGate";
import BackofficeShell from "@/components/BackofficeShell";

export const metadata: Metadata = {
  title: "Nexova | People & Operations",
  description: "Nexova internal operations back office.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body><AuthGate><BackofficeShell>{children}</BackofficeShell></AuthGate></body>
    </html>
  );
}
