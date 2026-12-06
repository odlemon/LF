"use client";

import React from "react";
import type { AiProviderConfig } from "../types";
import { endpointLabel, governedBy } from "../lib/deployment";
import { AI_PROCESSING_STATEMENT, HOSTING_STATEMENT, TRAINING_STATEMENT } from "@/lib/dataStatements";

/**
 * What leaves the firm, where it goes, and whose contract governs it.
 *
 * Stated from the live configuration rather than as a fixed marketing claim, because it changes
 * with the deployment: a firm on its own Azure resource has a different answer from one still on
 * Lysp's managed capacity, and only the firm's own security review can tell them apart. The
 * screen should not pretend otherwise.
 */
export function DataHandlingPanel({ config }: { config: AiProviderConfig | null }) {
  if (!config) {
    return null;
  }
  const host = endpointLabel(config);

  const rows: { label: string; value: React.ReactNode }[] = [
    {
      label: "Requests go to",
      value: <span className="font-mono">{host}</span>,
    },
    {
      label: "What is sent",
      value:
        "Only the text the feature needs. For pricing, that is the matter's scope, the rate card and past-matter figures relevant to it, and the firm's house view. Intake, negotiation, analytics and guideline reading send the text they work on. Uploaded files are sent as extracted text, not as documents. A client whose AI policy forbids it is never sent; a restricted client's details are redacted.",
    },
    {
      label: "What is not sent",
      value:
        "User credentials and API keys. Bill checks, rate lookups and rejection-log matching run without a model, and bill narratives are not stored, apart from short excerpts kept by four narrative checks.",
    },
    {
      label: "Retention and training",
      value: `${governedBy(config)} ${TRAINING_STATEMENT}`,
    },
    {
      label: "Where Lysp stores data",
      value: `${HOSTING_STATEMENT} ${AI_PROCESSING_STATEMENT}`,
    },
    {
      label: "Credential storage",
      value: (
        <>
          Encrypted at rest. Never returned by the API — only{" "}
          <span className="font-mono">{config.apiKeyHint}</span> is ever shown again.
        </>
      ),
    },
  ];

  return (
    <section className="rounded-[2rem] border border-border bg-surface">
      <header className="border-b border-border px-5 py-4">
        <h2 className="text-sm font-bold text-ink">Data handling</h2>
        <p className="mt-0.5 text-[12px] text-ink/60">
          Read from the deployment currently in use, not from a fixed statement.
        </p>
      </header>

      <dl className="divide-y divide-border">
        {rows.map((row) => (
          <div key={row.label} className="grid grid-cols-1 gap-1 px-5 py-3.5 sm:grid-cols-3 sm:gap-4">
            <dt className="text-[10px] font-bold uppercase tracking-wider text-ink/60 sm:pt-0.5">
              {row.label}
            </dt>
            <dd className="text-[13px] leading-relaxed text-ink/70 sm:col-span-2">{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
