import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nexova | Supplier Directory",
  description: "Internal supplier directory for Nexova procurement.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
