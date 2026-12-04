"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useSession } from "@/components/AuthGate";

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
  { label: "Supplier directory", href: "/suppliers", icon: "◇" },
  { label: "Talent pipeline", href: "http://localhost:3000", icon: "♙", external: true },
  { label: "Incident analysis", href: "/incidents", icon: "▤" },
];

export default function BackofficeShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { logout } = useSession();
  const [talentUrl, setTalentUrl] = useState("http://localhost:3000");

  useEffect(() => {
    setTalentUrl(appUrl(3000, process.env.NEXT_PUBLIC_TALENT_URL, window.location.host));
  }, []);

  const items = navigation.map((item) => {
    if (item.label === "Talent pipeline") return { ...item, href: talentUrl };
    return item;
  });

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
              {item.external && <span className="external-mark" aria-label="opens separate app">↗</span>}
            </>;
            return item.external ? (
              <a className={`nav-link${active ? " active" : ""}`} href={item.href} key={item.label} title={`Opens the ${item.label} app`} target="_blank" rel="noreferrer">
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
          <div><span className="eyebrow">Nexova</span><span className="topbar-divider">/</span><span className="eyebrow">People &amp; Operations</span></div>
          <button className="user-chip" type="button" onClick={logout}>Sign out</button>
        </header>
        <main className="workspace">{children}</main>
      </div>
    </div>
  );
}
