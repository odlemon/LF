"use client";

import React, { useState } from "react";
import Link from "next/link";
import { HiArrowRight, HiCheck, HiChevronDown, HiLockClosed, HiShieldCheck } from "react-icons/hi";
import { SECURITY_TOPICS } from "@/components/landing/security/topics";
import { SecurityBadge } from "@/components/landing/security/SecurityBadge";
import { MARKETING_SHELL, PageHeroHeader } from "@/components/landing/editorial";
import { useBookDemo } from "@/components/landing/BookDemoModal";
import { AI_PROCESSING_STATEMENT, HOSTING_STATEMENT, NARRATIVE_STATEMENT, TRAINING_STATEMENT } from "@/lib/dataStatements";

const TRUST_STRIP = [
  { label: "Isolation", value: "Separate per firm" },
  { label: "Training", value: "Never on your data" },
] as const;

const PILLARS = [
  {
    title: "Purpose-built controls",
    body: "Role-based access, single sign-on through your identity provider, audit logs, and a retention period you set for uploaded bill content.",
  },
  {
    title: "Separate per firm",
    body: HOSTING_STATEMENT,
  },
  {
    title: "No model training",
    body: TRAINING_STATEMENT,
  },
  {
    title: "Ethical walls",
    body: "Walls set in Lysp for a client hide that client and its pricing content from users outside the wall. Every change to a wall is recorded.",
  },
  {
    title: "Plain statements",
    body: NARRATIVE_STATEMENT,
  },
];

const CONTROL_DOMAINS = [
  {
    id: "encryption",
    title: "Hosting & storage",
    summary: "How firm data is separated, and what is kept.",
    points: [
      "Each firm's data is held in its own workspace, separate from every other firm's",
      "Model provider credentials are encrypted before they are stored and never returned by the API",
      "Bill narratives are not stored, apart from short excerpts in four narrative checks",
      "Every record belongs to one firm and is read only within that firm",
    ],
  },
  {
    id: "access",
    title: "Identity & access",
    summary: "Only the roles you authorize see rates, OCGs, and negotiations.",
    points: [
      "Single sign-on through your own identity provider",
      "Role-based access for pricing, partners, finance, billing, audit and clients",
      "Workspace isolation across firms - no data commingling",
      "Audit trail of sign-ins and of changes to settings, walls and rates",
    ],
  },
  {
    id: "lifecycle",
    title: "Data lifecycle",
    summary: "You decide how long uploaded bill content lives.",
    points: [
      "A retention period of 30 to 3,650 days for uploaded bill and unbilled-time content, or none",
      "After it, line content is cleared; findings, totals and outcomes stay",
      "Imported rejection logs are deleted at the end of the period",
      "Legal holds stop removal for the firm or for one client",
    ],
  },
  {
    id: "ai",
    title: "AI & model use",
    summary: "What a model is sent, and under whose terms.",
    points: [
      "Lysp does not train models on your data",
      "Only the text a feature needs is sent; bill checks and rate lookups run without a model",
      "Each client can be set to allow AI, allow AI only through a model deployment your firm connects and marks as its own, or refuse it",
      "Your firm's AI settings show the active provider and whose agreement governs retention",
    ],
  },
] as const;

const ARCHITECTURE = [
  {
    step: "01",
    title: "Your systems",
    body: "Matter history, rate cards, OCGs and PMS data come in only when you upload or connect them.",
  },
  {
    step: "02",
    title: "Lysp workspace",
    body: "A separate workspace per firm, with role-based access and an audit trail.",
  },
  {
    step: "03",
    title: "Model providers",
    body: "Used only when a feature needs AI, under the provider or deployment your firm configured.",
  },
] as const;

const DISCLOSURES = [
  {
    q: "How does Lysp define customer data?",
    a: "Customer data includes documents and structured firm records you upload or sync into Lysp - matter history, invoices, rate sheets, OCGs, and related pricing artifacts. Customer content means prompts, pricing requests, and model responses generated in the product.",
  },
  {
    q: "How is firm and client pricing data kept private?",
    a: "Access follows role-based controls, each firm's workspace is separate, and walls set for a client hide that client and its pricing content from users outside the wall. Model provider credentials are encrypted before they are stored.",
  },
  {
    q: "How is data held and processed?",
    a: `${HOSTING_STATEMENT} ${AI_PROCESSING_STATEMENT}`,
  },
  {
    q: "What does Lysp store from bills?",
    a: NARRATIVE_STATEMENT,
  },
  {
    q: "How do access controls work for sensitive pricing?",
    a: "Roles decide who can see rates, agreements and negotiations. Some roles see a summary or card view instead of rates, and a client flagged as strategic or G30 can be routed so that its rates are handled by a named team through a pricing request. You control what is ingested and how long uploaded bill content is retained.",
  },
  {
    q: "Can anyone train models on our data?",
    a: TRAINING_STATEMENT,
  },
  {
    q: "Which certifications does Lysp hold?",
    a: "Lysp maintains a SOC 2 Type II report and holds ISO/IEC 27001, ISO/IEC 27701, and ISO/IEC 42001 certifications. Request the security pack for current scope and validity documentation. HIPAA safeguards are covered on the HIPAA topic page.",
  },
];

export function SecurityPageContent() {
  const { openBookDemo } = useBookDemo();
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [activeDomain, setActiveDomain] = useState<(typeof CONTROL_DOMAINS)[number]["id"]>(
    "encryption",
  );
  const domain = CONTROL_DOMAINS.find((d) => d.id === activeDomain)!;

  return (
    <div className="relative w-full overflow-hidden bg-[#fefefc] text-[#0a0a0a]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_0%_0%,rgba(10,10,10,0.03),transparent_40%),radial-gradient(ellipse_at_100%_80%,rgba(10,10,10,0.025),transparent_45%)]"
      />

      {/* Hero */}
      <section className="relative border-b border-black/[0.06]">
        <div className={`${MARKETING_SHELL} pt-16 sm:pt-24 pb-12 sm:pb-16`}>
          <PageHeroHeader
            eyebrow="Enterprise security"
            title={
              <>
                Security built for
                <span className="text-[#0a0a0a]/60"> privileged pricing data.</span>
              </>
            }
            description="Rates, OCGs, realization, and negotiation history are among the most sensitive assets in a firm. Lysp is built so that information stays yours - separate per firm, auditable, and never used to train models."
          >
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => openBookDemo("security-pack")}
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#0a0a0a] px-6 py-3 text-[14px] font-semibold text-[#fefefc] hover:bg-black transition-colors cursor-pointer"
              >
                Request the security pack
                <HiArrowRight className="h-4 w-4" />
              </button>
              <a
                href="#topics"
                className="inline-flex items-center justify-center rounded-full border border-black/15 bg-white px-6 py-3 text-[14px] font-semibold text-[#0a0a0a] hover:bg-black/[0.03] transition-colors cursor-pointer"
              >
                View security topics
              </a>
            </div>
          </PageHeroHeader>

          <div className="mt-12 sm:mt-14 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {TRUST_STRIP.map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-black/[0.07] bg-white/80 px-4 py-4 sm:px-5 sm:py-5"
              >
                <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0a0a0a]/60">
                  {item.label}
                </p>
                <p className="mt-2 text-[14px] sm:text-[16px] font-semibold tracking-tight">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture */}
      <section id="architecture" className="relative scroll-mt-28">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8 lg:px-10 py-16 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold tracking-[0.22em] uppercase text-[#0a0a0a]/60">
              Architecture
            </p>
            <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight text-balance">
              How privileged pricing data moves - and where it stops.
            </h2>
            <p className="mt-3 text-[15px] text-[#0a0a0a]/60 leading-relaxed">
              Lysp keeps each firm&rsquo;s workspace separate and does not use your
              corpus to train models.
            </p>
          </div>

          <div className="mt-10 rounded-[1.75rem] border border-black/[0.08] bg-white overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-black/[0.06]">
              {ARCHITECTURE.map((item, i) => (
                <div key={item.step} className="relative p-6 sm:p-7">
                  {i < ARCHITECTURE.length - 1 ? (
                    <span
                      aria-hidden
                      className="hidden md:block absolute -right-2 top-1/2 -translate-y-1/2 z-10 text-[#0a0a0a]/20 text-lg"
                    >
                      →
                    </span>
                  ) : null}
                  <p className="text-[11px] font-semibold tabular-nums tracking-wider text-[#0a0a0a]/60">
                    {item.step}
                  </p>
                  <h3 className="mt-3 text-[16px] font-semibold tracking-tight">{item.title}</h3>
                  <p className="mt-2 text-[13px] sm:text-[14px] text-[#0a0a0a]/60 leading-relaxed">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Visual trust panel */}
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-[1.5rem] bg-[#0a0f0d] text-[#fefefc] p-6 sm:p-8 overflow-hidden relative">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_0%,rgba(254,254,252,0.08),transparent_45%)]"
              />
              <div className="relative">
                <div className="flex items-center gap-2 text-white/45">
                  <HiLockClosed className="h-4 w-4" />
                  <p className="text-[11px] font-semibold tracking-[0.2em] uppercase">
                    Workspace isolation
                  </p>
                </div>
                <h3 className="mt-4 text-xl sm:text-2xl font-semibold tracking-tight max-w-md">
                  Each firm’s rates, OCGs, and negotiations live in a separate workspace.
                </h3>
                <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {["Matter history", "Rate cards", "Negotiation log"].map((label) => (
                    <div
                      key={label}
                      className="rounded-xl border border-white/[0.08] bg-white/[0.04] px-4 py-4"
                    >
                      <div className="flex items-center gap-2">
                        <HiShieldCheck className="h-4 w-4 text-white/50" />
                        <p className="text-[13px] font-semibold">{label}</p>
                      </div>
                      <p className="mt-2 text-[11px] text-white/45">Separate per firm · Role-based · Audited</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-[1.5rem] border border-black/[0.08] bg-white p-6 sm:p-8 flex flex-col">
              <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#0a0a0a]/60">
                Ethical walls
              </p>
              <h3 className="mt-3 text-xl font-semibold tracking-tight">
                Restricted users do not see walled content.
              </h3>
              <p className="mt-3 text-[14px] text-[#0a0a0a]/60 leading-relaxed">
                Walls set in Lysp for a client hide that client and its pricing content from users
                outside the wall, and every change to a wall is recorded.
              </p>
              <ul className="mt-6 space-y-3">
                {[
                  "Client walls, set per client",
                  "Restricted users do not see the walled content",
                  "Every change recorded with who made it",
                ].map((line) => (
                  <li key={line} className="flex gap-2.5 items-start">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0a0a0a] text-[#fefefc]">
                      <HiCheck className="h-3 w-3" />
                    </span>
                    <span className="text-[14px] text-[#0a0a0a]/70 leading-snug">{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Control domains */}
      <section id="controls" className="relative scroll-mt-28 bg-[#f7f7f4] border-y border-black/[0.05]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8 lg:px-10 py-16 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold tracking-[0.22em] uppercase text-[#0a0a0a]/60">
              Controls
            </p>
            <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight text-balance">
              Security domains counsel and infosec review first.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
            <div
              className="lg:col-span-4 flex flex-col gap-2"
              role="tablist"
              aria-label="Security control domains"
            >
              {CONTROL_DOMAINS.map((item) => {
                const selected = activeDomain === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveDomain(item.id)}
                    className={`text-left rounded-2xl border px-5 py-4 transition-colors cursor-pointer ${
                      selected
                        ? "border-[#0a0a0a] bg-[#0a0a0a] text-[#fefefc]"
                        : "border-black/[0.08] bg-white text-[#0a0a0a] hover:bg-white/80"
                    }`}
                  >
                    <p className="text-[15px] font-semibold tracking-tight">{item.title}</p>
                    <p
                      className={`mt-1 text-[13px] leading-snug ${
                        selected ? "text-white/55" : "text-[#0a0a0a]/60"
                      }`}
                    >
                      {item.summary}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-8 rounded-[1.5rem] border border-black/[0.08] bg-white p-6 sm:p-8">
              <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#0a0a0a]/60">
                Detail
              </p>
              <h3 className="mt-3 text-xl sm:text-2xl font-semibold tracking-tight">{domain.title}</h3>
              <p className="mt-2 text-[15px] text-[#0a0a0a]/60 leading-relaxed">{domain.summary}</p>
              <ul className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {domain.points.map((point) => (
                  <li
                    key={point}
                    className="rounded-xl border border-black/[0.06] bg-[#fafaf8] px-4 py-4 flex gap-3"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0a0a0a] text-[#fefefc]">
                      <HiCheck className="h-3 w-3" />
                    </span>
                    <span className="text-[14px] text-[#0a0a0a]/75 leading-snug">{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Regions */}
      <section id="data-processing" className="relative scroll-mt-28">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8 lg:px-10 py-16 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold tracking-[0.22em] uppercase text-[#0a0a0a]/60">
              Data processing
            </p>
            <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight text-balance">
              How your data is separated, and who processes it.
            </h2>
            <p className="mt-3 text-[15px] text-[#0a0a0a]/60 leading-relaxed">
              {HOSTING_STATEMENT} {AI_PROCESSING_STATEMENT}
            </p>
          </div>
        </div>
      </section>

      {/* Standards and data-handling topics */}
      <section id="topics" className="relative scroll-mt-28 border-t border-black/[0.06]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8 lg:px-10 py-16 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold tracking-[0.22em] uppercase text-[#0a0a0a]/60">
              Standards and data handling
            </p>
            <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight">
              Security topics, with current status
            </h2>
            <p className="mt-3 text-[15px] text-[#0a0a0a]/60 leading-relaxed">
              Review individual topics for the controls Lysp implements, the options available to
              firms, and the assurance status published today.
            </p>
          </div>
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {SECURITY_TOPICS.map((topic) => (
              <Link
                key={topic.slug}
                href={`/security/${topic.slug}`}
                className="group min-w-0 rounded-2xl border border-black/[0.08] bg-white p-6 sm:p-7 flex flex-col transition-colors hover:bg-[#fafaf8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center">
                    <SecurityBadge id={topic.badgeId} title={topic.title} />
                  </span>
                  <span className="inline-flex min-h-7 max-w-[65%] items-center rounded-full border border-black/[0.1] bg-[#f7f7f5] px-3 py-1 text-[10px] font-semibold tracking-wide text-[#0a0a0a]/70">
                    {topic.status}
                  </span>
                </div>
                <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0a0a0a]/50">
                  {topic.category}
                </p>
                <h3 className="mt-1.5 text-[18px] font-semibold tracking-tight">{topic.title}</h3>
                <p className="mt-2 text-[14px] text-[#0a0a0a]/60 leading-relaxed">{topic.summary}</p>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-[12px] font-semibold text-[#0a0a0a]/60 group-hover:text-[#0a0a0a]">
                  View details <HiArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Pillars */}
      <section id="commitments" className="relative scroll-mt-28">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8 lg:px-10 pb-16 sm:pb-20">
          <div className="rounded-[1.5rem] border border-black/[0.08] bg-white overflow-hidden">
            <div className="px-6 sm:px-8 py-5 border-b border-black/[0.06]">
              <p className="text-[11px] font-semibold tracking-[0.22em] uppercase text-[#0a0a0a]/60">
                Protection built for pricing data
              </p>
              <p className="mt-2 text-[15px] text-[#0a0a0a]/60">
                Controls at every layer - from auth to model providers
              </p>
            </div>
            <ul>
              {PILLARS.map((item, i) => (
                <li
                  key={item.title}
                  className={`grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6 px-6 sm:px-8 py-6 sm:py-7 ${
                    i < PILLARS.length - 1 ? "border-b border-black/[0.06]" : ""
                  }`}
                >
                  <div className="sm:col-span-4 flex items-baseline gap-3">
                    <span className="text-[11px] font-semibold tabular-nums text-[#0a0a0a]/60 tracking-wider">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <h3 className="text-[16px] sm:text-[17px] font-semibold tracking-tight">
                      {item.title}
                    </h3>
                  </div>
                  <p className="sm:col-span-8 text-[14px] sm:text-[15px] text-[#0a0a0a]/60 leading-relaxed">
                    {item.body}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Disclosures */}
      <section id="disclosures" className="relative scroll-mt-28 border-t border-black/[0.06]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8 lg:px-10 py-16 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
            <div className="lg:col-span-4">
              <p className="text-[11px] font-semibold tracking-[0.22em] uppercase text-[#0a0a0a]/60">
                Disclosures
              </p>
              <h2 className="mt-3 text-xl sm:text-2xl font-semibold tracking-tight">
                Answers counsel and infosec ask first.
              </h2>
              <p className="mt-3 text-[14px] text-[#0a0a0a]/60 leading-relaxed">
                Data handling, access, model training and what is stored - in plain language.
              </p>
            </div>

            <div className="lg:col-span-8 flex flex-col gap-2">
              {DISCLOSURES.map((item, idx) => {
                const open = openIndex === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-2xl border border-black/[0.07] bg-white overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenIndex(open ? null : idx)}
                      className="w-full text-left px-5 sm:px-6 py-4 sm:py-5 flex items-start justify-between gap-4 cursor-pointer"
                      aria-expanded={open}
                    >
                      <span className="text-[14px] sm:text-[15px] font-semibold tracking-tight pr-2">
                        {item.q}
                      </span>
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f3f3f1] text-[#0a0a0a]/60 transition-transform duration-200 ${
                          open ? "rotate-180" : ""
                        }`}
                      >
                        <HiChevronDown className="h-4 w-4" />
                      </span>
                    </button>
                    <div
                      className="grid transition-[grid-template-rows] duration-300 ease-out"
                      style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
                    >
                      <div className="overflow-hidden">
                        <p className="px-5 sm:px-6 pb-5 sm:pb-6 text-[14px] text-[#0a0a0a]/60 leading-relaxed">
                          {item.a}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="relative bg-[#0a0a0a] text-[#fefefc]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(254,254,252,0.07),transparent_45%)]"
        />
        <div className="relative mx-auto max-w-[1200px] px-4 sm:px-8 lg:px-10 py-16 sm:py-20 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
          <div className="max-w-xl">
            <p className="text-[11px] font-semibold tracking-[0.22em] uppercase text-white/45">
              Security pack
            </p>
            <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight text-balance">
              Get the questionnaire answers and the architecture overview, and ask what evidence we can show today.
            </h2>
            <p className="mt-4 text-[15px] text-white/45 leading-relaxed">
              For procurement, infosec, and risk - packaged for enterprise review.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openBookDemo("security-pack")}
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#fefefc] px-6 py-3.5 text-[14px] font-semibold text-[#0a0a0a] hover:bg-white transition-colors cursor-pointer"
            >
              Request the security pack
              <HiArrowRight className="h-4 w-4" />
            </button>
            <a
              href="mailto:nyasha@lysp.ai"
              className="inline-flex items-center justify-center rounded-full border border-white/15 px-6 py-3.5 text-[14px] font-semibold text-white/80 hover:text-white hover:border-white/30 transition-colors"
            >
              nyasha@lysp.ai
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
