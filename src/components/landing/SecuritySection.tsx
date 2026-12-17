"use client";

import React from "react";
import Link from "next/link";
import { HiArrowRight } from "react-icons/hi";
import { MARKETING_SHELL, SectionHeader } from "@/components/landing/editorial";
import { SECURITY_TOPICS } from "@/components/landing/security/topics";
import { SecurityBadge } from "@/components/landing/security/SecurityBadge";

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
          description="Explore Lysp's security topics, product controls, data residency, and retention. Each topic page explains what is available and the assurance status currently published."
        />

        <div className="mt-10 sm:mt-12">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0a0a0a]/55">Security topics</p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SECURITY_TOPICS.map((topic) => (
              <li key={topic.slug} className="min-w-0">
                <Link
                  href={`/security/${topic.slug}`}
                  className="group flex h-full min-h-[190px] flex-col rounded-2xl border border-black/[0.08] bg-white p-5 transition-colors hover:bg-[#f7f7f5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black sm:p-6"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center">
                      <SecurityBadge id={topic.badgeId} title={topic.title} />
                    </span>
                    <span className="inline-flex min-h-7 max-w-[70%] items-center rounded-full border border-black/[0.1] bg-[#f7f7f5] px-3 py-1 text-[10px] font-semibold tracking-wide text-[#0a0a0a]/70">
                      {topic.status}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold tracking-tight">{topic.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#0a0a0a]/65">{topic.summary}</p>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs font-semibold text-[#0a0a0a]/60 group-hover:text-[#0a0a0a]">
                    Read details <HiArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-12 sm:mt-14 flex flex-col items-start gap-4">
          <Link
            href="/security#controls"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0a0a0a] px-7 py-3.5 text-[14px] font-semibold text-[#fefefc] hover:bg-black transition-colors cursor-pointer"
          >
            Explore security controls
            <HiArrowRight className="h-4 w-4" />
          </Link>
          <p className="text-[12px] text-[#0a0a0a]/60 text-left max-w-md leading-relaxed">
            Review access controls, data handling, retention, and the published assurance status.
          </p>
        </div>
      </div>
    </section>
  );
}
