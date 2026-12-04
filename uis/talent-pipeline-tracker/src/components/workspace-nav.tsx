"use client";

import Link from "next/link";
import type { MouseEvent } from "react";

function appUrl(port: number, path: string, currentHost: string): string {
  const destination = new URL(`${window.location.protocol}//${currentHost}`);
  if (destination.hostname.includes("github.dev")) {
    destination.hostname = destination.hostname.replace(/-\d+(?=\.|$)/, `-${port}`);
    destination.port = "";
  } else {
    destination.port = String(port);
  }
  destination.pathname = path;
  return destination.toString();
}

function prepareWorkspaceLink(path: string) {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    const configuredUrl = process.env.NEXT_PUBLIC_BACKOFFICE_URL;
    event.currentTarget.href = configuredUrl
      ? new URL(path, configuredUrl).toString()
      : appUrl(3002, path, window.location.host);
  };
}

export default function WorkspaceNav() {
  return (
    <nav className="workspace-nav" aria-label="Nexova workspace">
      <a className="workspace-brand" href="http://localhost:3002/" onClick={prepareWorkspaceLink("/")} target="_blank" rel="noreferrer" aria-label="Open Nexova workspace home">
        <span className="workspace-brand-mark">N</span>
        <span className="workspace-brand-copy"><strong>Nexova</strong><small>People &amp; Operations</small></span>
      </a>
      <span className="workspace-nav-divider" aria-hidden="true" />
      <div className="workspace-nav-links">
        <Link className="workspace-nav-link current" href="/" aria-current="page">Talent pipeline</Link>
        <a className="workspace-nav-link" href="http://localhost:3002/suppliers" onClick={prepareWorkspaceLink("/suppliers")} target="_blank" rel="noreferrer">Supplier directory <span aria-hidden="true">↗</span></a>
        <a className="workspace-nav-link" href="http://localhost:3002/incidents" onClick={prepareWorkspaceLink("/incidents")} target="_blank" rel="noreferrer">Incident analysis <span aria-hidden="true">↗</span></a>
      </div>
      <span className="workspace-nav-hint">Opens in a new tab</span>
    </nav>
  );
}