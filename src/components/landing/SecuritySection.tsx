"use client";

import React from "react";
import Link from "next/link";
import { HiArrowRight } from "react-icons/hi";
import { MARKETING_SHELL, SectionHeader } from "@/components/landing/editorial";

const SECURITY_CONTROLS = [
  {
    number: "01",
    title: "Firm-scoped data",
    description: "Records are scoped to the firm context so one firm's workspace stays separate from another's.",
  },
  {
    number: "02",
    title: "Role-based permissions",
    description: "Access to pricing, billing, and review actions is governed by assigned permissions.",
  },
  {
    number: "03",
    title: "Client access walls",
    description: "Configured client restrictions are applied to firm users and client records.",
  },
  {
    number: "04",
    title: "Auditable decisions",
    description: "Business-significant actions can be traced through the platform's audit history.",
  },
];

/**
 * Security overview highlights controls implemented in the product. Certification badges
 * remain off this page unless the corresponding independent evidence is available.
 */
export function SecuritySection() {
  return (
    <section id="security" className="relative w-full overflow-hidden bg-[#fefefc] text-[#0a0a0a]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(10,10,10,0.03),transparent_50%)]"
      />

      <div className={`${MARKETING_SHELL} pt-20 sm:pt-28 pb-20 sm:pb-28`}>
        <SectionHeader
          eyebrow="Enterprise security"
          title="Security and controls built for pricing data"
          description="Pricing and billing workflows handle sensitive commercial data. Lysp uses firm-scoped records, permission-based access, client walls, and audit history to support careful handling of that information."
        />

        <div className="mt-10 sm:mt-12">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0a0a0a]/55">Controls in the product</p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SECURITY_CONTROLS.map((control) => (
              <li key={control.number} className="min-w-0 rounded-2xl border border-black/[0.08] bg-white p-5 sm:p-6">
                <span className="inline-flex min-h-7 items-center rounded-full border border-black/[0.1] bg-[#f7f7f5] px-3 text-[11px] font-semibold tracking-wide text-[#0a0a0a]/70">
                  {control.title}
                </span>
                <p className="mt-4 text-sm leading-relaxed text-[#0a0a0a]/65">{control.description}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-12 sm:mt-14 flex flex-col items-start gap-4">
          <Link
            href="/security"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0a0a0a] px-7 py-3.5 text-[14px] font-semibold text-[#fefefc] hover:bg-black transition-colors cursor-pointer"
          >
            Explore enterprise security
            <HiArrowRight className="h-4 w-4" />
          </Link>
          <p className="text-[12px] text-[#0a0a0a]/60 text-left max-w-md leading-relaxed">
            Full controls, data handling, ethical walls, and disclosure answers on our security page.
          </p>
        </div>
      </div>
    </section>
  );
}
