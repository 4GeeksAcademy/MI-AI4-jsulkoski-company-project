"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useSession } from "@/components/session-context";

function appUrl(port: number, override: string | undefined, currentHost: string): string {
  if (override) return override;
  const destination = new URL(`${window.location.protocol}//${currentHost}`);
  if (destination.hostname.includes("github.dev")) {
    destination.hostname = destination.hostname.replace(/-\d+(?=\.|$)/, `-${port}`);
  } else {
    destination.port = String(port);
  }
  return destination.origin;
}

const navigation = [
  { label: "Overview", href: "/", icon: "▦" },
  { label: "Inventory", href: "/backoffice/inventory/products", icon: "▣" },
  { label: "Supplier directory", href: "/suppliers", icon: "◇" },
  { label: "Talent pipeline", href: "http://localhost:3000", icon: "♙", external: true },
  { label: "Incident manager", href: "/incident-manager", icon: "▦" },
  { label: "Incident analysis", href: "/incidents", icon: "▤" },
];

export default function BackofficeShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { logout } = useSession();
  const [talentUrl, setTalentUrl] = useState("http://localhost:3000");

  useEffect(() => {
    // Resolve the browser's forwarded dev-port host only after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTalentUrl(appUrl(3000, process.env.NEXT_PUBLIC_TALENT_URL, window.location.host));
  }, []);

  const items = navigation.map((item) => {
    if (item.label === "Talent pipeline") return { ...item, href: talentUrl };
    return item;
  });
  const currentPage = pathname === "/suppliers" || pathname.startsWith("/suppliers/")
    ? "Supplier directory"
    : pathname === "/inventory" || pathname.startsWith("/inventory/") || pathname === "/backoffice/inventory" || pathname.startsWith("/backoffice/inventory/")
      ? "Inventory management"
    : pathname === "/incidents" || pathname.startsWith("/incidents/")
      ? "Incident analysis"
    : pathname === "/incident-manager" || pathname.startsWith("/incident-manager/")
      ? "Incident manager"
      : "Overview";

  return (
    <div className="backoffice-layout">
      <aside className="sidebar" aria-label="Main navigation">
        <Link className="brand" href="/" aria-label="Nexova back office home">
          N<span className="brand-mark">.</span>
          <small>People &amp; Operations</small>
        </Link>
        <div className="nav-label">Workspace</div>
        <nav className="nav-list">
          {items.map((item) => {
            const active = !item.external && (pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`)));
            const content = <>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
              {item.external && <span className="external-mark" aria-hidden="true">↗</span>}
            </>;
            return item.external ? (
              <a className="nav-link" href={item.href} key={item.label} aria-label={`${item.label} (opens in a new tab)`} title={`Opens the separate ${item.label} app in a new tab`} target="_blank" rel="noopener noreferrer">
                {content}
              </a>
            ) : (
              <Link className={`nav-link${active ? " active" : ""}`} href={item.href} key={item.label} aria-current={active ? "page" : undefined}>
                {content}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-footnote">Internal tools · Nexova</div>
      </aside>

      <div className="backoffice-main">
        <header className="topbar">
          <div className="topbar-location" aria-label={`Nexova back office, ${currentPage}`}><span className="eyebrow">Nexova</span><span className="topbar-divider" aria-hidden="true">/</span><span className="eyebrow">{currentPage}</span></div>
          <button className="user-chip" type="button" onClick={logout}>Sign out</button>
        </header>
        <main className="workspace">{children}</main>
      </div>
    </div>
  );
}
