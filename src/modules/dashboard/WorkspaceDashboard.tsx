"use client";

import Link from "next/link";
import { HiOutlineArrowRight } from "react-icons/hi";
import { workspaceLinks } from "@/lib/utils/dashboardAccess";

/**
 * The landing screen for a role that may not see firm metrics (billing, for example): shortcuts
 * to the work its permissions open, and no request for figures the server would refuse.
 */
export function WorkspaceDashboard({ firstName, greeting, today, permissions }: {
  firstName: string;
  greeting: string;
  today: string;
  permissions: readonly string[] | undefined;
}) {
  const links = workspaceLinks(permissions);
  return (
    <div className="relative min-h-full pb-12">
      <div className="relative mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-5 pt-6 sm:gap-7 sm:px-8 sm:pt-8 animate-fade-in">
        <header>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink/60">{today}</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1.5 text-sm text-ink/60">Your billing work, one click away.</p>
        </header>
        {links.length === 0 ? (
          <p className="text-sm text-ink/60">
            Your role has no workspace shortcuts yet. Use the menu to open the areas you have access to.
          </p>
        ) : (
          <section className="grid grid-cols-1 gap-3 md:grid-cols-2" aria-label="Workspace shortcuts">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="group flex items-start gap-4 rounded-[2rem] border border-border/70 bg-surface p-5 transition-colors hover:border-ink/20"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">{link.eyebrow}</p>
                  <h2 className="mt-1 text-base font-semibold tracking-tight text-ink">{link.title}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink/60">{link.body}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-ink transition-all group-hover:gap-2">
                    {link.cta}
                    <HiOutlineArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
