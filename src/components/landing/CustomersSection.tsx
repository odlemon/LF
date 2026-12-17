import React from "react";

type CustomerTeam = {
  number: string;
  name: string;
  description: string;
};

const CUSTOMER_TEAMS: CustomerTeam[] = [
  {
    number: "01",
    name: "Pricing & finance",
    description: "Set rates, model matter economics, and understand where margin moves.",
  },
  {
    number: "02",
    name: "Partners & business development",
    description: "Shape a commercial proposal around the client, scope, and relationship.",
  },
  {
    number: "03",
    name: "Billing teams",
    description: "Check invoices against agreed rates and client billing requirements.",
  },
  {
    number: "04",
    name: "Client reviewers",
    description: "Review proposals and respond through a dedicated client workspace.",
  },
];

export function CustomersSection() {
  return (
    <section
      id="customers"
      className="relative w-full border-b border-black/[0.06] bg-[#fefefc] py-10 sm:py-12"
      aria-labelledby="customers-heading"
    >
      <div className="mx-auto max-w-[1200px] px-5 py-14 sm:px-8 sm:py-18 lg:px-10 lg:py-20">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#0a0a0a]/60">
              Customer teams
            </p>
            <h2 id="customers-heading" className="mt-4 text-balance text-3xl font-semibold leading-tight tracking-tight text-[#0a0a0a] sm:text-4xl">
              One matter. Every team in sync.
            </h2>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#0a0a0a]/65 sm:text-base">
              Lysp connects the people who shape, agree, and review a legal fee—from the first proposal through pre-bill checks.
            </p>
          </div>
          <p className="max-w-xs text-sm leading-relaxed text-[#0a0a0a]/55">
            Built for the teams involved in pricing and billing, with each role working in the same matter context.
          </p>
        </div>

        <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:mt-12 lg:grid-cols-4">
          {CUSTOMER_TEAMS.map((team) => (
            <li key={team.number} className="min-w-0 rounded-2xl border border-black/[0.08] bg-white p-5 sm:p-6">
              <span className="text-xs font-semibold tabular-nums tracking-[0.16em] text-[#0a0a0a]/45">{team.number}</span>
              <h3 className="mt-8 text-lg font-semibold tracking-tight text-[#0a0a0a]">{team.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#0a0a0a]/60">{team.description}</p>
            </li>
          ))}
        </ul>
        </div>
    </section>
  );
}
