"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Ratebook, Guidelines and Preflight live as views inside Commercial Billing. These links name them in the
 * sidebar so someone looking for "guidelines" or "ratebook" finds them without knowing the workspace.
 */
const LINKS = [
  { label: "Ratebook", view: "ratebook", hash: "", needsRatebook: true },
  { label: "Guidelines", view: "preflight", hash: "#guidelines", needsRatebook: false },
  { label: "Preflight", view: "preflight", hash: "", needsRatebook: false },
] as const;

interface Props {
  canReadRatebook: boolean;
  canReadPreflight: boolean;
  onNavigate?: () => void;
}

export function CommercialBillingSubNav(props: Props) {
  // useSearchParams needs a Suspense boundary; the fallback is the same links without a highlight.
  return (
    <Suspense fallback={<SubNavLinks {...props} activeView={null} />}>
      <ActiveSubNav {...props} />
    </Suspense>
  );
}

function ActiveSubNav(props: Props) {
  const pathname = usePathname();
  const params = useSearchParams();
  const activeView = pathname === "/commercial-billing"
    ? params.get("view") ?? (props.canReadRatebook ? "ratebook" : "preflight")
    : null;
  return <SubNavLinks {...props} activeView={activeView} />;
}

function SubNavLinks({ canReadRatebook, canReadPreflight, onNavigate, activeView }: Props & { activeView: string | null }) {
  const links = LINKS.filter((link) => (link.needsRatebook ? canReadRatebook : canReadPreflight));
  if (links.length === 0) return null;
  return (
    <ul className="mb-1 ml-[1.625rem] flex flex-col gap-0.5 border-l border-border pl-3" aria-label="Commercial Billing">
      {links.map((link) => {
        // Guidelines sits inside the Preflight view; only the Preflight link lights up for it.
        const active = activeView === link.view && link.hash === "";
        return (
          <li key={link.label}>
            <Link
              href={`/commercial-billing?view=${link.view}${link.hash}`}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`block rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                active ? "bg-field text-ink" : "text-ink/55 hover:bg-hover hover:text-ink"
              }`}
            >
              {link.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
