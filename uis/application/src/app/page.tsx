"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

function talentUrl(currentHost: string): string {
  const destination = new URL(`${window.location.protocol}//${currentHost}`);
  if (destination.hostname.includes("github.dev")) {
    destination.hostname = destination.hostname.replace(/-\d+(?=\.|$)/, "-3000");
  } else {
    destination.port = "3000";
  }
  return destination.origin;
}

export default function Home() {
  const [talentAppUrl, setTalentAppUrl] = useState("http://localhost:3000");

  useEffect(() => {
    // Resolve the browser's forwarded dev-port host only after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTalentAppUrl(process.env.NEXT_PUBLIC_TALENT_URL ?? talentUrl(window.location.host));
  }, []);

  return (
    <>
      <div className="eyebrow page-kicker">Workspace / Overview</div>
      <header className="heading overview-heading">
        <div><h1>People &amp; Operations</h1><p>Your shared workspace for Nexova&apos;s internal operational tools.</p></div>
      </header>
      <section className="module-grid" aria-label="Back-office modules">
        <Link className="module-card" href="/backoffice/inventory/products">
          <span className="module-icon">▣</span><span className="module-status">Available here</span>
          <h2>Inventory management</h2><p>Track Nexova assets and stock, record asset entries and exits, and review order history.</p><span className="module-link">Open inventory <span aria-hidden="true">→</span></span>
        </Link>
        <Link className="module-card" href="/suppliers">
          <span className="module-icon">◇</span><span className="module-status">Available here</span>
          <h2>Supplier directory</h2><p>Manage partners, supplier categories, rates, and renewals.</p><span className="module-link">Open directory <span aria-hidden="true">→</span></span>
        </Link>
        <a className="module-card" href={talentAppUrl} target="_blank" rel="noopener noreferrer" aria-label="Open Talent pipeline in a new tab">
          <span className="module-icon">♙</span><span className="module-status linked">Separate app</span>
          <h2>Talent pipeline</h2><p>Review candidate records and recruitment stages.</p><span className="module-link">Open talent tracker <span aria-hidden="true">↗</span></span>
        </a>
        <Link className="module-card" href="/incidents">
          <span className="module-icon">▤</span><span className="module-status">Available here</span>
          <h2>Incident analysis</h2><p>Analyze support ticket data and export operational metrics.</p><span className="module-link">Open incident analysis <span aria-hidden="true">→</span></span>
        </Link>
        <Link className="module-card" href="/incident-manager">
          <span className="module-icon">▦</span><span className="module-status">Available here</span>
          <h2>Incident manager</h2><p>Register operational incidents, track their status, and review organization-wide summaries.</p><span className="module-link">Open incident manager <span aria-hidden="true">→</span></span>
        </Link>
      </section>
      <p className="overview-note">Supplier management, incident management, and incident analysis share this workspace and sign-in. The talent tracker remains a separate app for now.</p>
    </>
  );
}
