/**
 * Who may load the firm dashboard (GET /api/v1/analytics/dashboard).
 *
 * Mirrors the endpoint's @PreAuthorize: the ANALYTICS_READ permission, or one of the roles the
 * dashboard is the landing screen for. Anyone else gets a workspace dashboard built from what
 * they can open, so the page never asks for figures the server will refuse.
 */
export const FIRM_DASHBOARD_ROLES = ["ADMIN", "SUPER_ADMIN", "PARTNER", "FINANCE", "CRM"] as const;

export function canViewFirmDashboard(
  roles: readonly string[] | undefined,
  permissions: readonly string[] | undefined
): boolean {
  if (permissions?.includes("ANALYTICS_READ")) return true;
  return (roles ?? []).some((role) => (FIRM_DASHBOARD_ROLES as readonly string[]).includes(role));
}

export type WorkspaceLink = { href: string; eyebrow: string; title: string; body: string; cta: string };

/** The shortcuts a user without firm metrics sees, limited to what their permissions open. */
export function workspaceLinks(permissions: readonly string[] | undefined): WorkspaceLink[] {
  const has = (p: string) => permissions?.includes(p) ?? false;
  const links: WorkspaceLink[] = [];
  if (has("PREFLIGHT_READ")) {
    links.push(
      { href: "/commercial-billing?view=preflight", eyebrow: "Preflight", title: "Check invoices before they go out",
        body: "Run a billing file against the client's guidelines and agreed rates.", cta: "Open Preflight" },
      { href: "/commercial-billing?view=invoices", eyebrow: "Invoices", title: "Invoices and what is outstanding",
        body: "Filter by status and open any invoice for its checks and payments.", cta: "Open invoices" },
      { href: "/commercial-billing?view=approvals", eyebrow: "Approvals needed", title: "Waiting on a client or partner",
        body: "Pre-bill approvals and reviews that hold an invoice back.", cta: "Open approvals" }
    );
  }
  if (has("RATEBOOK_READ")) {
    links.push({ href: "/commercial-billing?view=ratebook", eyebrow: "Ratebook", title: "Agreed rates by client",
      body: "The live agreements Preflight checks invoices against.", cta: "Open ratebook" });
  }
  return links;
}
