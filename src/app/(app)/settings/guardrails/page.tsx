"use client";

import React, { Suspense, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import {
  HiOutlineBookOpen,
  HiOutlineClipboardCheck,
  HiOutlineCurrencyPound,
  HiOutlineGlobe,
  HiOutlinePencil,
  HiOutlineScale,
  HiOutlineShieldCheck,
  HiOutlineTrendingDown,
  HiOutlineUserGroup,
} from "react-icons/hi";
import { useGuardrails } from "@/modules/firm/hooks/useFirm";
import { usePermission } from "@/hooks/usePermission";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Tabs, type TabItem } from "@/components/ui/Tabs";
import type { ApiError } from "@/lib/apiError";
import {
  BillChecksSection,
  ClientGuidelinesSection,
  PercentField,
  Pill,
  PlatformsSection,
  RelatedLink,
  eyebrow,
  label,
  surface,
} from "@/modules/firm/guardrails/GuardrailSections";

/** Who approves a discount above the partner limit, as the backend names it. */
const APPROVER_LABEL: Record<string, string> = { COMMITTEE: "Pricing Committee" };

/** Checks every pricing scenario runs against the client's records (deterministic, no AI). */
const PRICE_CHECKS: { title: string; text: string; blocks: boolean }[] = [
  { title: "Rate above the guideline cap", text: "A rate is above the hourly cap in the client's published guideline.", blocks: true },
  { title: "Grade not approved", text: "A grade is not on the client's live agreed rates.", blocks: true },
  { title: "Grade the client will not pay for", text: "The client's guideline excludes the grade.", blocks: true },
  { title: "Too many timekeepers", text: "More grades are staffed than the client allows on a matter.", blocks: true },
  { title: "Fees above the approval threshold", text: "The client must approve before work starts.", blocks: false },
  { title: "Fees above the client's budget", text: "The total is over the budget in the client's guideline.", blocks: false },
  { title: "PO number missing", text: "The client requires a PO and none is on file.", blocks: false },
  { title: "Cap in another currency", text: "The guideline caps rates, but not in the price's currency. Caps are never converted.", blocks: false },
];

function fmt(n: number) {
  return Number.isFinite(n) ? `${Number(n.toFixed(2))}%` : "—";
}

/* ------------------------------------------------------------------ Pricing */

function PricingSection() {
  const { guardrails, isLoading, error, updateGuardrails } = useGuardrails();
  const canEdit = usePermission("FIRM_UPDATE");

  const [minMarginPct, setMinMarginPct] = useState(35);
  const [discountAutoMaxPct, setDiscountAutoMaxPct] = useState(8);
  const [discountPartnerMaxPct, setDiscountPartnerMaxPct] = useState(18);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [tryMargin, setTryMargin] = useState(30);
  const [tryDiscount, setTryDiscount] = useState(10);

  // Re-seed the form whenever the server's guardrails change (adjusting state during render).
  const [seededFrom, setSeededFrom] = useState<typeof guardrails>(null);
  if (guardrails !== seededFrom) {
    setSeededFrom(guardrails);
    if (guardrails) {
      setMinMarginPct(guardrails.minMarginPct);
      setDiscountAutoMaxPct(guardrails.discountAutoMaxPct);
      setDiscountPartnerMaxPct(guardrails.discountPartnerMaxPct);
    }
  }

  if (isLoading && !guardrails) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-busy="true" aria-label="Loading pricing limits">
        <div className="h-72 animate-pulse rounded-2xl bg-field" />
        <div className="h-72 animate-pulse rounded-2xl bg-field" />
      </div>
    );
  }
  if (error && !guardrails) return <Alert variant="error" message={error} />;

  const reset = () => {
    setIsEditing(false);
    if (guardrails) {
      setMinMarginPct(guardrails.minMarginPct);
      setDiscountAutoMaxPct(guardrails.discountAutoMaxPct);
      setDiscountPartnerMaxPct(guardrails.discountPartnerMaxPct);
    }
  };

  const inRange = (n: number) => Number.isFinite(n) && n >= 0 && n <= 100;
  const problem = !inRange(minMarginPct) || !inRange(discountAutoMaxPct) || !inRange(discountPartnerMaxPct)
    ? "Use a percentage from 0 to 100."
    : discountAutoMaxPct >= discountPartnerMaxPct
      ? "The automatic limit must be below the partner limit."
      : null;
  const dirty = guardrails != null && (minMarginPct !== guardrails.minMarginPct
    || discountAutoMaxPct !== guardrails.discountAutoMaxPct || discountPartnerMaxPct !== guardrails.discountPartnerMaxPct);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (problem) return;
    setIsSaving(true);
    try {
      await updateGuardrails({ minMarginPct, discountAutoMaxPct, discountPartnerMaxPct });
      toast.success("Pricing limits saved.");
      setIsEditing(false);
    } catch (err) {
      toast.error((err as ApiError).message || "The limits could not be saved.");
    } finally {
      setIsSaving(false);
    }
  };

  const approverCode = guardrails?.discountAbovePartnerApprover ?? "COMMITTEE";
  const approver = APPROVER_LABEL[approverCode] ?? approverCode;
  const valid = (n: number) => (Number.isFinite(n) ? n : 0);
  const scaleMax = Math.max(40, Math.ceil((valid(discountPartnerMaxPct) * 1.6) / 10) * 10);
  const pos = (n: number) => `${Math.min(100, Math.max(0, (valid(n) / scaleMax) * 100))}%`;
  const scaleOk = !problem;

  const marginOk = Number.isFinite(tryMargin) && tryMargin >= minMarginPct;
  const route = !Number.isFinite(tryDiscount) || tryDiscount <= 0 || tryDiscount <= discountAutoMaxPct ? "AUTO"
    : tryDiscount <= discountPartnerMaxPct ? "PARTNER" : "ABOVE";
  const routeText = { AUTO: "Approved automatically", PARTNER: "A partner approves", ABOVE: `${approver} approves` }[route];

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      {canEdit && !isEditing && (
        <div className="flex justify-end">
          <Button type="button" variant="primary" onClick={() => setIsEditing(true)}>
            <HiOutlinePencil aria-hidden className="mr-1.5 size-4" /> Edit pricing limits
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section aria-labelledby="margin-title" className={`${surface} flex flex-col overflow-hidden`}>
          <header className="flex items-center gap-3 border-b border-border/70 px-5 py-4">
            <span aria-hidden className="flex size-8 items-center justify-center rounded-xl border border-border bg-field text-ink/75"><HiOutlineScale className="size-4" /></span>
            <div>
              <h2 id="margin-title" className="text-[15px] font-bold tracking-tight text-ink">Margin floor</h2>
              <p className="text-xs text-ink/55">The lowest profit margin the firm will price at.</p>
            </div>
          </header>
          <div className="flex flex-1 flex-col gap-5 p-5">
            {isEditing ? (
              <label htmlFor="min-margin" className="flex max-w-[12rem] flex-col gap-1.5">
                <span className={label}>Minimum margin</span>
                <PercentField id="min-margin" ariaLabel="Minimum margin" value={minMarginPct} onChange={setMinMarginPct} />
              </label>
            ) : (
              <div>
                <p className={label}>Minimum margin</p>
                <p className="mt-1 text-5xl font-bold tracking-tight tabular-nums text-ink">{fmt(minMarginPct)}</p>
              </div>
            )}
            <div>
              <div className="relative h-2 overflow-hidden rounded-full bg-field" aria-hidden>
                <div className="absolute inset-y-0 left-0 bg-[repeating-linear-gradient(135deg,var(--color-ink)_0_2px,transparent_2px_6px)] opacity-25" style={{ width: `${Math.min(100, Math.max(0, valid(minMarginPct)))}%` }} />
                <div className="absolute inset-y-0 w-0.5 bg-ink" style={{ left: `${Math.min(100, Math.max(0, valid(minMarginPct)))}%` }} />
              </div>
              <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-ink/45" aria-hidden><span>0%</span><span>50%</span><span>100%</span></div>
            </div>
            <div className="mt-auto rounded-xl bg-field/60 p-4">
              <p className="text-xs font-bold text-ink">Below the floor</p>
              <ul className="mt-2 flex list-disc flex-col gap-1 pl-4 text-xs leading-5 text-ink/65">
                <li>A client&apos;s counter-offer cannot be accepted, and a counter below it cannot be sent.</li>
                <li>The pricing request is flagged as a high-severity pricing anomaly.</li>
              </ul>
            </div>
          </div>
        </section>

        <section aria-labelledby="discount-title" className={`${surface} flex flex-col overflow-hidden`}>
          <header className="flex items-center gap-3 border-b border-border/70 px-5 py-4">
            <span aria-hidden className="flex size-8 items-center justify-center rounded-xl border border-border bg-field text-ink/75"><HiOutlineTrendingDown className="size-4" /></span>
            <div>
              <h2 id="discount-title" className="text-[15px] font-bold tracking-tight text-ink">Discount authority</h2>
              <p className="text-xs text-ink/55">Who must approve a discount, by its size.</p>
            </div>
          </header>
          <div className="flex flex-1 flex-col gap-5 p-5">
            <div className="grid grid-cols-2 gap-3">
              <label htmlFor="auto-max" className="flex flex-col gap-1.5">
                <span className={label}>Automatic up to</span>
                {isEditing
                  ? <PercentField id="auto-max" ariaLabel="Automatic approval up to" value={discountAutoMaxPct} onChange={setDiscountAutoMaxPct} />
                  : <span className="text-3xl font-bold tracking-tight tabular-nums text-ink">{fmt(discountAutoMaxPct)}</span>}
              </label>
              <label htmlFor="partner-max" className="flex flex-col gap-1.5">
                <span className={label}>Partner up to</span>
                {isEditing
                  ? <PercentField id="partner-max" ariaLabel="Partner approval up to" value={discountPartnerMaxPct} onChange={setDiscountPartnerMaxPct} />
                  : <span className="text-3xl font-bold tracking-tight tabular-nums text-ink">{fmt(discountPartnerMaxPct)}</span>}
              </label>
            </div>

            {scaleOk ? (
              <div>
                <div className="flex h-9 overflow-hidden rounded-full border border-border text-[10px] font-bold uppercase tracking-wider">
                  <div className="flex items-center justify-center bg-field text-ink/60" style={{ width: pos(discountAutoMaxPct) }}><span className="truncate px-1">Auto</span></div>
                  <div className="flex items-center justify-center bg-ink/25 text-ink" style={{ width: `calc(${pos(discountPartnerMaxPct)} - ${pos(discountAutoMaxPct)})` }}><span className="truncate px-1">Partner</span></div>
                  <div className="flex flex-1 items-center justify-center bg-ink text-on-primary"><span className="truncate px-1">{approver}</span></div>
                </div>
                <div className="relative mt-1.5 h-4 text-[11px] tabular-nums text-ink/50" aria-hidden>
                  <span className="absolute left-0">0%</span>
                  <span className="absolute -translate-x-1/2" style={{ left: pos(discountAutoMaxPct) }}>{fmt(discountAutoMaxPct)}</span>
                  <span className="absolute -translate-x-1/2" style={{ left: pos(discountPartnerMaxPct) }}>{fmt(discountPartnerMaxPct)}</span>
                  <span className="absolute right-0">{scaleMax}%</span>
                </div>
              </div>
            ) : (
              <p className="flex h-[3.4rem] items-center rounded-xl bg-field/70 px-4 text-xs text-ink/55">The scale shows once the limits are valid.</p>
            )}

            <ol className="mt-auto flex flex-col divide-y divide-border/70 rounded-xl border border-border px-4 text-xs">
              <li className="flex items-center justify-between gap-3 py-2.5"><span className="text-ink/65">Up to {fmt(discountAutoMaxPct)}</span><span className="font-bold text-ink">Approved automatically</span></li>
              <li className="flex items-center justify-between gap-3 py-2.5"><span className="text-ink/65">Up to {fmt(discountPartnerMaxPct)}</span><span className="font-bold text-ink">A partner approves</span></li>
              <li className="flex items-center justify-between gap-3 py-2.5"><span className="text-ink/65">Above {fmt(discountPartnerMaxPct)}</span><span className="text-right font-bold text-ink">{approver} approves · flagged as an anomaly</span></li>
            </ol>
          </div>
        </section>
      </div>

      {isEditing && (
        <div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-2xl border border-ink/15 bg-surface/95 p-4 shadow-[0_8px_30px_rgba(10,10,10,0.12)] backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <p className={`text-sm ${problem ? "font-semibold text-ink" : "text-ink/60"}`} role={problem ? "alert" : undefined}>
            {problem ?? (dirty ? "New limits apply to prices and approvals from the moment you save." : "No changes yet.")}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={reset} disabled={isSaving}>Cancel</Button>
            <Button type="submit" variant="primary" loading={isSaving} disabled={Boolean(problem) || !dirty}>Save limits</Button>
          </div>
        </div>
      )}

      <section aria-labelledby="try-title" className={`${surface} grid grid-cols-1 overflow-hidden lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]`}>
        <div className="flex flex-col gap-4 border-b border-border/70 p-5 lg:border-b-0 lg:border-r">
          <div>
            <h2 id="try-title" className="text-[15px] font-bold tracking-tight text-ink">Try a price</h2>
            <p className="text-xs leading-5 text-ink/55">See how a margin and discount would be treated{isEditing ? " under the limits you are editing" : ""}.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label htmlFor="try-margin" className="flex flex-col gap-1.5"><span className={label}>Margin</span>
              <PercentField id="try-margin" ariaLabel="Margin to try" value={tryMargin} onChange={setTryMargin} />
            </label>
            <label htmlFor="try-discount" className="flex flex-col gap-1.5"><span className={label}>Discount</span>
              <PercentField id="try-discount" ariaLabel="Discount to try" value={tryDiscount} onChange={setTryDiscount} />
            </label>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2" aria-live="polite">
          <div className={`flex flex-col gap-2 rounded-xl p-4 ${marginOk ? "border border-border bg-field/40" : "bg-ink text-on-primary"}`}>
            <p className={`text-[10px] font-bold uppercase tracking-wider ${marginOk ? "text-ink/50" : "opacity-70"}`}>Margin</p>
            <p className="text-lg font-bold tracking-tight">{marginOk ? "Above the floor" : "Below the floor"}</p>
            <p className={`text-xs leading-5 ${marginOk ? "text-ink/60" : "opacity-80"}`}>
              {marginOk ? `${fmt(tryMargin)} meets the ${fmt(minMarginPct)} minimum.` : `${fmt(tryMargin)} is under ${fmt(minMarginPct)}: it cannot be accepted and is flagged as an anomaly.`}
            </p>
          </div>
          <div className={`flex flex-col gap-2 rounded-xl p-4 ${route === "ABOVE" ? "bg-ink text-on-primary" : "border border-border bg-field/40"}`}>
            <p className={`text-[10px] font-bold uppercase tracking-wider ${route === "ABOVE" ? "opacity-70" : "text-ink/50"}`}>Discount</p>
            <p className="text-lg font-bold tracking-tight">{routeText}</p>
            <p className={`text-xs leading-5 ${route === "ABOVE" ? "opacity-80" : "text-ink/60"}`}>
              {route === "AUTO" ? `Within the ${fmt(discountAutoMaxPct)} automatic limit.`
                : route === "PARTNER" ? `Over ${fmt(discountAutoMaxPct)}, within the partner's ${fmt(discountPartnerMaxPct)}.`
                  : `Over the partner's ${fmt(discountPartnerMaxPct)}; also flagged as an anomaly.`}
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="price-checks-title" className={`${surface} flex flex-col overflow-hidden`}>
        <header className="flex items-center gap-3 border-b border-border/70 px-5 py-4">
          <span aria-hidden className="flex size-8 items-center justify-center rounded-xl border border-border bg-field text-ink/75"><HiOutlineShieldCheck className="size-4" /></span>
          <div>
            <h2 id="price-checks-title" className="text-[15px] font-bold tracking-tight text-ink">Every price is also checked against the client</h2>
            <p className="text-xs text-ink/55">From the client&apos;s published guideline, live agreed rates and approval terms. A blocker stops the price until it is fixed.</p>
          </div>
        </header>
        <ul className="grid grid-cols-1 gap-px bg-border/70 sm:grid-cols-2">
          {PRICE_CHECKS.map((check) => (
            <li key={check.title} className="flex items-start justify-between gap-3 bg-surface px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">{check.title}</p>
                <p className="text-xs leading-5 text-ink/55">{check.text}</p>
              </div>
              <Pill strong={check.blocks}>{check.blocks ? "Blocker" : "Warning"}</Pill>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RelatedLink href="/settings/approval-matrix" icon={<HiOutlineUserGroup />} title="Approval matrix" text="Who approves a pricing request, by value and practice area." />
        <RelatedLink href="/settings/volume-discounts" icon={<HiOutlineCurrencyPound />} title="Volume discounts" text="Discounts a client earns as its fees grow." />
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ Page */

type Category = "pricing" | "guidelines" | "checks" | "platforms";

function GuardrailsContent() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const canPricing = usePermission("FIRM_READ");
  const canGuidelines = usePermission("RATEBOOK_READ");
  const canChecks = usePermission("PREFLIGHT_READ");

  const tabs: TabItem<Category>[] = [
    ...(canPricing ? [{ id: "pricing" as const, label: "Pricing", icon: HiOutlineScale }] : []),
    ...(canGuidelines ? [{ id: "guidelines" as const, label: "Client guidelines (OCG)", icon: HiOutlineBookOpen }] : []),
    ...(canChecks ? [{ id: "checks" as const, label: "Bill checks", icon: HiOutlineClipboardCheck }] : []),
    ...(canChecks ? [{ id: "platforms" as const, label: "E-billing platforms", icon: HiOutlineGlobe }] : []),
  ];
  const requested = params.get("tab") as Category | null;
  const active: Category | undefined = tabs.find((t) => t.id === requested)?.id ?? tabs[0]?.id;

  const select = (id: Category) => router.replace(`${pathname}?tab=${id}`, { scroll: false });

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-[1200px] flex-col gap-6 px-4 py-8 text-ink/90 sm:px-8">
      <header>
        <p className={eyebrow}>Settings</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Guardrails</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/60">Every limit the firm holds its work to, in one place: its own pricing limits, each client&apos;s billing guidelines, the checks every bill runs, and the e-billing platforms&apos; rules.</p>
      </header>
      {tabs.length === 0 || !active ? (
        <Alert variant="warning" message="You do not have access to any guardrails." />
      ) : (
        <>
          <Tabs tabs={tabs} activeId={active} onChange={select} scrollable />
          {active === "pricing" && <PricingSection />}
          {active === "guidelines" && <ClientGuidelinesSection />}
          {active === "checks" && <BillChecksSection />}
          {active === "platforms" && <PlatformsSection />}
        </>
      )}
    </div>
  );
}

export default function GuardrailsPage() {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-8"><div className="h-40 animate-pulse rounded-2xl bg-field" /></div>}>
      <GuardrailsContent />
    </Suspense>
  );
}
