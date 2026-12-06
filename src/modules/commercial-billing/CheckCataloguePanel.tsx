"use client";

import { useCallback, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Drawer } from "@/components/ui/Drawer";
import { getCheckCatalogue, getCheckPacks, getCheckResultSheet, getCheckRatesFreshness } from "@/lib/api/modules/check-catalogue.api";
import { Button, EmptyNote, PanelHeader, QueryFeedback, StatusBadge, Uid, focusRingClassName, humanLabel, panelClassName, useBillingQuery } from "./billing-ui";
import {
  CATEGORY_LABELS, OWNER_ROLE_LABELS, RULE_BASIS_LABELS, SOURCE_TYPE_LABELS,
} from "./check-catalogue.types";
import type { CatalogueCategory, CheckCatalogue, CheckDefinition, CheckResultCell, CheckResultSheet, PlatformPack } from "./check-catalogue.types";

/** R15: the read-only Preflight check catalogue, reachable from the Preflight area. */
export function CheckCataloguePanel() {
  const [open, setOpen] = useState(false);
  return (
    <section aria-label="Check catalogue" className={`${panelClassName} space-y-4`}>
      <PanelHeader
        title="Check catalogue"
        description="Every check Preflight runs, with the verdict it gives, who acts on it, which files it reads and where its rule comes from."
        actions={<Button variant="secondary" aria-haspopup="dialog" onClick={() => setOpen(true)}>Show catalogue</Button>}
      />
      <Drawer
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Check catalogue"
        description="Every check Preflight runs, with the verdict it gives, who acts on it and where its rule comes from."
        size="xl"
      >
        <CatalogueBody />
      </Drawer>
    </section>
  );
}

function CatalogueBody() {
  const load = useCallback((signal: AbortSignal) => getCheckCatalogue(signal), []);
  const catalogue = useBillingQuery(load);
  const loadSheet = useCallback((signal: AbortSignal) => getCheckResultSheet(signal), []);
  const sheet = useBillingQuery(loadSheet).data;
  const [category, setCategory] = useState<CatalogueCategory | "ALL">("ALL");
  const [query, setQuery] = useState("");
  const data = catalogue.data;
  const groups = useMemo(() => group(data, query), [data, query]);
  if (!data) return <QueryFeedback {...catalogue} />;
  const shown = category === "ALL" ? groups : groups.filter(([key]) => key === category);
  const matching = shown.reduce((total, [, checks]) => total + checks.length, 0);

  return (
    <div className="space-y-6">
      <p className="text-sm text-ink/70">
        Catalogue <span className="font-semibold tabular-nums text-ink">v{data.version}</span> · <span className="tabular-nums">{data.checks.length}</span> checks · an invoice with no finding is <StatusBadge status="READY" />
      </p>
      <p className="text-xs text-ink/60">Findings keep narrative excerpts of up to 80 characters only for the narrative checks (block billing, vague narrative, internal activity, several attendees). Every other check stores no narrative text.</p>
      {sheet && <ResultSheetBanner sheet={sheet} />}
      <div className="space-y-1">
        <label htmlFor="check-catalogue-search" className="text-xs font-semibold text-ink">Search checks</label>
        <input
          id="check-catalogue-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name, code or field, e.g. block billing or LINE_ITEM_TOTAL"
          className={`h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink/40 ${focusRingClassName}`}
        />
        <p role="status" aria-live="polite" className="text-xs text-ink/60">{matching} of {data.checks.length} checks shown</p>
      </div>
      <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
        {(["ALL", ...groups.map(([key]) => key)] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={category === key}
            onClick={() => setCategory(key)}
            className={`h-9 cursor-pointer whitespace-nowrap rounded-full border px-4 text-xs font-bold ${focusRingClassName} ${category === key ? "border-ink bg-ink text-surface" : "border-border bg-surface text-ink/70 hover:border-ink/30"}`}
          >
            {key === "ALL" ? "All" : CATEGORY_LABELS[key]}
          </button>
        ))}
      </div>

      {matching === 0 && <EmptyNote>No check matches that search.</EmptyNote>}
      {shown.map(([key, checks]) => (
        <section key={key} aria-label={CATEGORY_LABELS[key]} className="space-y-3">
          <h3 className="text-sm font-bold text-ink">{CATEGORY_LABELS[key]} <span className="font-normal tabular-nums text-ink/50">· {checks.length}</span></h3>
          <ul className="space-y-2">
            {checks.map((check) => <CheckRow key={check.code} check={check} packs={data.platformPacks} proof={sheet?.results[check.code]} />)}
          </ul>
        </section>
      ))}

      <section aria-label="Platform packs" className="space-y-3 border-t border-border pt-5">
        <h3 className="text-sm font-bold text-ink">Platform packs</h3>
        <p className="text-xs text-ink/60">Rules marked Unconfirmed could not be checked against published vendor guidance; they only ever give REVIEW.</p>
        {data.platformPacks.length === 0 && <EmptyNote>No platform packs are published.</EmptyNote>}
        {data.platformPacks.map((pack) => <PlatformPackCard key={pack.id} pack={pack} />)}
      </section>

      <section aria-label="Client pack terms" className="space-y-2 border-t border-border pt-5">
        <h3 className="text-sm font-bold text-ink">Client pack terms</h3>
        <p className="text-xs text-ink/60">A client pack is versioned and states these terms (a value, or NONE for no restriction). A term the pack does not state is reported as a coverage gap, never a silent pass.</p>
        <ul className="flex flex-wrap gap-2">
          {data.clientPackTerms.map((term) => <li key={term}><Badge>{humanLabel(term)}</Badge></li>)}
        </ul>
      </section>
    </div>
  );
}

function CheckRow({ check, packs, proof }: { check: CheckDefinition; packs: PlatformPack[]; proof?: CheckResultSheet["results"][string] }) {
  const platformRules = packs.flatMap((pack) => pack.rules.filter((rule) => rule.code === check.code).map((rule) => ({ pack, rule })));
  return (
    <li className="min-w-0 space-y-2 rounded-2xl border border-border bg-surface p-4 text-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-bold text-ink wrap-anywhere">{check.title}</p>
          <Uid>{check.code}</Uid>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
          <StatusBadge status={check.defaultVerdict} />
          <Badge>{OWNER_ROLE_LABELS[check.ownerRole]}</Badge>
          {check.coverageGap && <Badge>Coverage gap</Badge>}
        </div>
      </div>
      <p className="text-ink/80"><span className="font-semibold text-ink">Next action:</span> {check.nextAction}</p>
      <dl className="grid gap-x-5 gap-y-1 text-xs text-ink/60 sm:grid-cols-2">
        <div className="min-w-0"><dt className="inline font-semibold">Applies to </dt><dd className="inline">{check.appliesTo.map((type) => SOURCE_TYPE_LABELS[type]).join(", ")}</dd></div>
        <div className="min-w-0"><dt className="inline font-semibold">Source </dt><dd className="inline">{RULE_BASIS_LABELS[check.basis]}{check.governingTerm ? ` · ${check.governingTerm}` : ""}</dd></div>
        <div className="min-w-0 wrap-anywhere"><dt className="inline font-semibold">Reads </dt><dd className="inline">{check.inputFields.join(", ")}</dd></div>
        <div className="min-w-0 wrap-anywhere"><dt className="inline font-semibold">Does not read </dt><dd className="inline">{check.doesNotRead.join("; ")}</dd></div>
        <div className="min-w-0 wrap-anywhere sm:col-span-2"><dt className="inline font-semibold">Narrative </dt><dd className="inline">{narrativeStatement(check.narrativeRetention)}</dd></div>
        <div className="min-w-0"><dt className="inline font-semibold">Risk </dt><dd className="inline">{check.currencyBearing ? "Amount in the invoice currency" : "No amount"}</dd></div>
      </dl>
      {proof && <p className="border-t border-border pt-2 text-xs text-ink/70 wrap-anywhere">
        <span className="font-semibold text-ink">Proven on seeded bills </span>
        {check.appliesTo.map((type) => `${SOURCE_TYPE_LABELS[type]}: ${proofLabel(proof[type])}`).join(" · ")}
      </p>}
      {platformRules.length > 0 && <ul className="space-y-1 border-t border-border pt-2 text-xs text-ink/70">
        {platformRules.map(({ pack, rule }) => <li key={`${pack.id}-${rule.ruleId}`} className="wrap-anywhere">
          {pack.name} v{pack.version} · {rule.ruleId} · {humanLabel(rule.verdict)}{rule.confirmation === "UNCONFIRMED" ? " · Unconfirmed" : ""}
        </li>)}
      </ul>}
    </li>
  );
}

function proofLabel(cell?: CheckResultCell) {
  if (!cell) return "not run";
  if (cell.status === "FOUND") return cell.unexpected === 0 ? "found, no false positive" : `found, ${cell.unexpected} unexpected`;
  if (cell.status === "EXCEPTION") return `cannot be built or cannot fire (${cell.reason ?? "see result sheet"})`;
  if (cell.status === "MISSED") return "MISSED";
  return humanLabel(cell.status);
}

/** UAT 6.4: the headline of the published result sheet, with the full sheet one click away. */
function ResultSheetBanner({ sheet }: { sheet: CheckResultSheet }) {
  const [show, setShow] = useState(false);
  const download = () => {
    const url = URL.createObjectURL(new Blob([sheet.markdown], { type: "text/markdown" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "PREFLIGHT_CHECK_RESULT_SHEET.md";
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <section aria-label="Check result sheet" className="space-y-2 rounded-2xl border border-border bg-field/40 p-4 text-sm">
      <p className="font-bold text-ink">Result sheet · proof that each check finds what it claims</p>
      <p className="text-ink/80">
        One breach was seeded per check and file format on an otherwise clean bill and run through the real check path:
        <span className="font-semibold tabular-nums"> {sheet.found} of {sheet.inScope}</span> found,
        <span className="font-semibold tabular-nums"> {sheet.missed}</span> missed,
        <span className="font-semibold tabular-nums"> {sheet.exceptions}</span> cannot be built or cannot fire (reasons in the sheet),
        <span className="font-semibold tabular-nums"> {sheet.unexpectedFindings}</span> unexpected findings of {sheet.findingsRaised} raised,
        <span className="font-semibold tabular-nums"> {sheet.controlFalsePositives}</span> false positives on {sheet.controlBills} clean control bills.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" aria-expanded={show} onClick={() => setShow((value) => !value)}>{show ? "Hide full result sheet" : "Read full result sheet"}</Button>
        <Button variant="secondary" onClick={download}>Download (Markdown)</Button>
      </div>
      {show && <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-surface p-3 text-xs text-ink/80">{sheet.markdown}</pre>}
    </section>
  );
}

function PlatformPackCard({ pack }: { pack: PlatformPack }) {
  return (
    <div className="min-w-0 space-y-3 rounded-2xl border border-border bg-field/40 p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-bold text-ink">{pack.name}</p>
        <Badge>Version {pack.version}</Badge>
        <span className="text-xs text-ink/60">{pack.accepts.map((type) => SOURCE_TYPE_LABELS[type]).join(", ")}</span>
      </div>
      <ul className="space-y-2">
        {pack.rules.map((rule) => (
          <li key={rule.ruleId} className="min-w-0 space-y-1 border-t border-border pt-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold tabular-nums text-ink">{rule.ruleId}</span>
              <StatusBadge status={rule.verdict} />
              <Badge variant={rule.confirmation === "CONFIRMED" ? "success" : "warning"}>{rule.confirmation === "CONFIRMED" ? "Confirmed" : "Unconfirmed"}</Badge>
              <Uid>{rule.code}</Uid>
            </div>
            <p className="text-ink/80">{rule.description}</p>
            <p className="text-xs text-ink/60 wrap-anywhere">Basis: {rule.source}</p>
          </li>
        ))}
      </ul>
      {pack.notes && <p className="text-xs text-ink/60">{pack.notes}</p>}
    </div>
  );
}

/** R15: the catalogue and pack versions one check applied, shown with its findings. */
export function CheckPacksApplied({ checkUid }: { checkUid: string }) {
  const load = useCallback((signal: AbortSignal) => getCheckPacks(checkUid, signal), [checkUid]);
  const packs = useBillingQuery(load);
  if (packs.error) return null;
  if (!packs.data) return <QueryFeedback {...packs} />;
  if (packs.data.length === 0) return <p className="text-xs text-ink/60">Checked before pack versions were recorded.</p>;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-ink/70">
      <span className="font-semibold text-ink">Rules applied</span>
      {packs.data.map((pack) => <Badge key={`${pack.kind}-${pack.packId}`}>{pack.label}</Badge>)}
    </div>
  );
}

/** REQ-054 (D-50): the 45-day stale-rates note on a bill check; nothing shows while the rates are fresh. */
export function CheckRatesFreshnessNote({ checkUid }: { checkUid: string }) {
  const load = useCallback((signal: AbortSignal) => getCheckRatesFreshness(checkUid, signal), [checkUid]);
  const freshness = useBillingQuery(load);
  if (freshness.error || !freshness.data || !freshness.data.anyStale) return null;
  const stale = freshness.data.agreements.filter((agreement) => agreement.stale);
  return (
    <div role="note" aria-label="Rates may be out of date" className="rounded-[2rem] border border-ink/20 bg-field px-5 py-4 text-sm text-ink">
      <p className="font-semibold">Rates may be out of date</p>
      {stale.map((agreement) => (
        <p key={agreement.agreementUid} className="mt-1 text-ink/70">
          Agreement v<span className="tabular-nums">{agreement.version}</span>: {agreement.note}
        </p>
      ))}
    </div>
  );
}

function matches(check: CheckDefinition, query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [check.title, check.code, check.nextAction, check.inputFields.join(" "), check.doesNotRead.join(" "), check.governingTerm ?? ""]
    .some((text) => text.toLowerCase().includes(needle) || text.toLowerCase().replaceAll("_", " ").includes(needle));
}

function group(data?: CheckCatalogue, query = ""): [CatalogueCategory, CheckDefinition[]][] {
  if (!data) return [];
  const order = Object.keys(CATEGORY_LABELS) as CatalogueCategory[];
  return order
    .map((key) => [key, data.checks.filter((check) => check.category === key && matches(check, query))] as [CatalogueCategory, CheckDefinition[]])
    .filter(([, checks]) => checks.length > 0);
}

/** "keeps up to 80 characters of the narrative in the finding" -> "This check keeps up to 80 characters of the narrative in the finding." */
function narrativeStatement(retention: string): string {
  return `This check ${retention.replace(/\.$/, "")}.`;
}
