"use client";

import { isAxiosError } from "axios";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { HiChevronRight } from "react-icons/hi";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import type { BadgeVariant } from "@/components/ui/Badge";
import { Button as BaseButton } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { usePermission } from "@/hooks/usePermission";
import { listClients } from "@/lib/api/modules/firm.api";
import { PERMISSIONS } from "@/lib/utils/permissions";
import { SkeletonLines } from "@/components/ui/Skeleton";
import { pricingRequestLinkFromApiError } from "./clientRateRequestLink";

/* ---------- Shared presentation tokens for the Commercial Billing workspace ---------- */

/** Top-level card: same radius / border / shadow as the house table cards. */
export const panelClassName = "min-w-0 rounded-[2rem] border border-border/60 bg-surface p-5 shadow-sm sm:p-6";
/** Second-level card nested inside a panel, drawer or modal. */
export const insetClassName = "min-w-0 rounded-2xl border border-border bg-field/40 p-4";
export const gridClassName = "grid min-w-0 gap-4 sm:grid-cols-2";
export const focusRingClassName = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
export const linkClassName = `rounded-sm font-semibold text-ink underline underline-offset-4 hover:text-ink/70 ${focusRingClassName}`;
export const eyebrowClassName = "text-[10px] font-bold uppercase tracking-[0.18em] text-ink/60";
export const labelClassName = "text-[10px] font-bold uppercase tracking-wider text-ink/60";
export const helpClassName = "text-xs leading-5 text-ink/60";
export const sectionTitleClassName = "text-lg font-bold tracking-tight text-ink";
export const checkboxClassName = `size-4 shrink-0 cursor-pointer rounded accent-ink ${focusRingClassName}`;
export const fileInputClassName = "!h-auto cursor-pointer py-1.5 !pl-1.5 file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-ink file:px-3 file:py-1 file:text-xs file:font-bold file:text-on-primary";
export const thClassName = "whitespace-nowrap px-4 py-3.5";
export const tdClassName = "px-4 py-3.5 align-top";
/** Numeric cell: right-aligned, tabular figures, never wraps mid-value. */
export const numericTdClassName = "px-4 py-3.5 align-top whitespace-nowrap text-right tabular-nums";

export const BILLING_ROUTE_LABELS = { UNKNOWN: "Unknown", MANUAL: "Manual submission", EBILLING: "E-billing platform" } as const;

export function humanLabel(value: string) {
  return value.toLowerCase().replaceAll("_", " ").replace(/^./, (initial) => initial.toUpperCase());
}

export function money(amount: number, currency: string) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);
}

export function fieldText(data: FormData, key: string) {
  return String(data.get(key) ?? "").trim();
}

function errorMessage(error: unknown) {
  if (isAxiosError<{ message?: string; detail?: string }>(error)) {
    const status = error.response?.status;
    return error.response?.data?.message || error.response?.data?.detail || (
      status ? `The request failed (HTTP ${status}).` : "Commercial Billing could not reach the API."
    );
  }
  return error instanceof Error ? error.message : "The request could not be completed.";
}

export function useBillingQuery<T>(load: (signal: AbortSignal) => Promise<T>, clientProfileUid?: string | null) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ load: typeof load; attempt: number; data?: T; error?: string; pricingRequestUrl?: string | null }>();
  const reload = useCallback(() => setAttempt((previous) => previous + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => { if (!controller.signal.aborted) setResult({ load, attempt, data }); },
      (error: unknown) => { if (!controller.signal.aborted) setResult({
        load, attempt, error: errorMessage(error), pricingRequestUrl: pricingRequestLinkFromApiError(error, clientProfileUid),
      }); },
    );
    return () => controller.abort();
  }, [load, attempt, clientProfileUid]);

  const current = result?.load === load ? result : undefined;
  return {
    data: current?.data,
    error: current?.attempt === attempt ? current.error : undefined,
    pricingRequestUrl: current?.attempt === attempt ? current.pricingRequestUrl : undefined,
    loading: current?.attempt !== attempt,
    reload,
  };
}

/**
 * A query that stays idle until `enabled` is first true (e.g. a section is expanded) and refetches
 * whenever `refreshKey` changes. `fetcher` must be stable (useCallback).
 */
export function useLazyBillingQuery<T>(enabled: boolean, fetcher: (signal: AbortSignal) => Promise<T>, refreshKey: number, clientProfileUid?: string | null) {
  const load = useCallback((signal: AbortSignal): Promise<T | undefined> => enabled ? fetcher(signal) : Promise.resolve(undefined), [enabled, fetcher]);
  const query = useBillingQuery(load, clientProfileUid);
  const { reload } = query;
  const seenKey = useRef(refreshKey);

  useEffect(() => {
    if (seenKey.current === refreshKey) return;
    seenKey.current = refreshKey;
    reload();
  }, [refreshKey, reload]);

  return query;
}

export { findingLineLabel } from "./findingLineLabel";

export function useBillingAction(clientProfileUid?: string | null) {
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [pricingRequestUrl, setPricingRequestUrl] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
      setPricingRequestUrl(null);
    try {
      await action();
    } catch (error) {
      setError(errorMessage(error));
        setPricingRequestUrl(pricingRequestLinkFromApiError(error, clientProfileUid));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return { busy, error, pricingRequestUrl, run };
}

/* ---------- Controls ---------- */

/** The shared pill Button with the workspace's visible keyboard focus ring. */
export function Button({ className = "", ...props }: ComponentProps<typeof BaseButton>) {
  return <BaseButton className={`${focusRingClassName} ${className}`} {...props} />;
}

export const fieldErrorTextClassName = "pl-1 text-[10px] font-bold text-red-600 dark:text-red-400";

export function Field({ label, hint, error, className = "", children }: { label: string; hint?: ReactNode; error?: string; className?: string; children: ReactNode }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <label className="flex min-w-0 flex-col gap-1.5">
        <span className={`pl-1 ${labelClassName}`}>{label}</span>
        {children}
      </label>
      {error && <p role="alert" className={fieldErrorTextClassName}>{error}</p>}
      {hint && <p className={`pl-1 ${helpClassName}`}>{hint}</p>}
    </div>
  );
}

type SelectOption = ComponentProps<typeof Select>["options"][number];

/**
 * The shared custom dropdown, wired for this module's forms: works controlled (`value`) or
 * uncontrolled (`defaultValue`), submits through FormData via `name`, and keeps native
 * "required" validation through a visually hidden proxy input. `disabled` mirrors a disabled
 * native select (value is not submitted); `readOnly` locks the choice but still submits it.
 */
export function SelectField({ label, ariaLabel, options, value, defaultValue = "", onChange, name, required, disabled, readOnly, placeholder, hint, className = "" }: {
  label: string;
  ariaLabel?: string;
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  placeholder?: string;
  hint?: ReactNode;
  className?: string;
}) {
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const useProxy = Boolean(required && name && !disabled && !readOnly);

  return (
    <div className={`relative flex min-w-0 flex-col gap-1.5 ${className}`}>
      <Select
        label={label}
        ariaLabel={ariaLabel ?? label}
        options={options}
        value={current}
        placeholder={placeholder}
        disabled={disabled || readOnly}
        name={disabled || useProxy ? undefined : name}
        onChange={(next) => {
          if (value === undefined) setInner(next);
          onChange?.(next);
        }}
      />
      {useProxy && <input tabIndex={-1} aria-hidden="true" name={name} value={current} required onChange={() => undefined} className="pointer-events-none absolute bottom-0 left-8 h-px w-px opacity-0" />}
      {hint && <p className={`pl-1 ${helpClassName}`}>{hint}</p>}
    </div>
  );
}

/* ---------- Feedback ---------- */

export function QueryFeedback({ loading, error, reload }: { loading: boolean; error?: string; reload: () => void }) {
  if (error) return <div className="space-y-3"><Alert variant="error" message={error} /><Button variant="secondary" onClick={reload}>Try again</Button></div>;
  if (loading) return <SkeletonLines label="Loading" />;
  return null;
}

export function ActionError({ message }: { message?: string }) {
  return message ? <div role="alert"><Alert variant="error" message={message} /></div> : null;
}

/** Compact dashed placeholder for an empty sub-section (the shared EmptyState is for whole lists). */
export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-border px-4 py-4 text-sm text-ink/60">{children}</p>;
}

/* ---------- Status badges: one mapping for the whole workspace ---------- */

const STATUS_VARIANTS: Record<string, BadgeVariant> = {
  READY: "success", CONFIRMED: "success", MATCHED: "success", COVERED: "success", ACTIVE: "success", PUBLISHED: "success",
  CLOSED: "success", VERIFIED_COMPLIANT: "success", QUOTE_FOUND_IN_PDF_TEXT: "success",
  REVIEW: "warning", PENDING: "warning", AMBIGUOUS: "warning", CLIENT_UNRESOLVED: "warning", EXPIRED: "warning", OVERDUE: "warning",
  HOLD: "error", CLIENT_MISMATCH: "error", NOT_COMPLIANT: "error",
  AGREED: "primary",
};

export function statusVariant(status?: string | null): BadgeVariant {
  return (status && STATUS_VARIANTS[status]) || "neutral";
}

/** Verdict / lifecycle pill. Colour is reserved for verdict-like states; everything else is neutral. */
export function StatusBadge({ status, label, fallback = "Not reported", className, size }: { status?: string | null; label?: ReactNode; fallback?: string; className?: string; size?: "sm" | "md" }) {
  return <Badge variant={statusVariant(status)} className={className} size={size}>{label ?? (status ? humanLabel(status) : fallback)}</Badge>;
}

/* ---------- Incomplete coverage: a check Lysp could not fully run ---------- */

const COVERAGE_GAP_LABELS: Record<string, string> = {
  CLIENT_IDENTITY_MISSING: "Client identifier missing or not mapped",
  CLIENT_IDENTITY_AMBIGUOUS: "Client identifier maps to several clients",
  CLIENT_IDENTITY_MISMATCH: "Client identifier maps to a different client",
  ENTITY_IDENTITY_MISSING: "Billed-entity identifier not mapped",
  ENTITY_IDENTITY_AMBIGUOUS: "Billed-entity identifier maps to several clients",
  ENTITY_IDENTITY_MISMATCH: "Billed-entity identifier maps to a different client",
  MATTER_IDENTITY_MISSING: "Matter identifier missing or not mapped",
  MATTER_IDENTITY_AMBIGUOUS: "Matter identifier maps to several matters",
  MATTER_IDENTITY_MISMATCH: "Matter identifier maps to a different client or matter",
  IDENTITY_CONFIRMATION_REQUIRED: "Identity not yet confirmed by a biller",
  AGREEMENT_MISSING: "No live Ratebook agreement",
  AGREEMENT_AMBIGUOUS: "Several live agreements match",
  TIMEKEEPER_APPROVAL_MISSING: "Agreement has no approved timekeeper list",
  AGREED_RATE_MISSING: "No agreed rate for a billed timekeeper or grade",
  RATE_APPLICABILITY_AMBIGUOUS: "More than one Ratebook rate could apply",
  RATE_CURRENCY_MISMATCH: "Ratebook rate is in a different currency",
  GUIDELINES_MISSING: "No published guideline covers the service date",
  GUIDELINES_AMBIGUOUS: "Several published guidelines match",
  HOURLY_RATE_CAP_CURRENCY_MISSING: "Rate cap not published in the invoice currency",
  HOURLY_RATE_CAP_LEVEL_UNMATCHED: "Grade not among the guideline's capped levels",
  GUIDELINE_MANUAL_REVIEW_REQUIRED: "A guideline rule is not machine-checkable",
  TASK_CODE_MISSING: "Task code missing",
  BILLING_ROUTE_UNKNOWN: "Billing route not confirmed",
  EBILLING_COVERAGE_UNKNOWN: "E-billing coverage unknown",
  EBILLING_COVERAGE_AMBIGUOUS: "Conflicting e-billing coverage records",
  EBILLING_NOT_REQUIRED_PENDING: "E-billing exception awaiting a second confirmation",
  EBILLING_IDENTIFIER_MISSING: "No e-billing client identifier mapped",
  EBILLING_IDENTIFIER_AMBIGUOUS: "Several e-billing client identifiers mapped",
  EBILLING_PLATFORM_PACK_MISSING: "No platform rule pack published",
  PO_REQUIRED_NOT_SUPPLIED: "Client requires a PO; not verified on the invoice",
  PREBILL_APPROVAL_REQUIRED: "Client requires pre-bill approval",
  APPROVAL_REQUIREMENTS_UNKNOWN: "Client approval requirements not recorded",
  MISSING_TERM_REASON_NOT_RECORDED: "Reason for the missing term not recorded",
  CATALOGUE_SOURCE_DATA_MISSING: "Invoice format lacks fields some checks need",
  CATALOGUE_TERM_MISSING: "No client-pack term for some checks",
};

export function coverageGapLabel(code: string) {
  return COVERAGE_GAP_LABELS[code] ?? humanLabel(code);
}

/** Neutral chip for a check with coverage gaps; the gap labels are its tooltip and screen-reader text. */
export function IncompleteCoverageChip({ gaps }: { gaps?: string[] | null }) {
  const labels = (gaps ?? []).map(coverageGapLabel).join(" · ");
  return (
    <span title={labels || undefined} className="inline-flex max-w-full">
      <Badge>Incomplete coverage</Badge>
      {labels && <span className="sr-only">: {labels}</span>}
    </span>
  );
}

/** Muted gap detail under the badges in a table cell: the gap labels, clamped to two lines. */
export function CoverageGapNote({ gaps, className = "" }: { gaps: string[]; className?: string }) {
  const labels = gaps.map(coverageGapLabel).join(" · ");
  return <p aria-hidden="true" title={labels} className={`mt-1.5 line-clamp-2 max-w-[16rem] text-xs leading-4 text-ink/50 ${className}`}>{labels}</p>;
}

/* ---------- Layout pieces ---------- */

/** Internal identifiers: always small, muted, monospace secondary text. */
export function Uid({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`break-all font-mono text-[11px] font-normal text-ink/50 ${className}`}>{children}</span>;
}

export function PanelHeader({ eyebrow, title, description, actions, as: Heading = "h2" }: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  as?: "h2" | "h3" | "h4";
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="min-w-[min(100%,18rem)] flex-1">
        {eyebrow && <p className={`mb-1 ${eyebrowClassName}`}>{eyebrow}</p>}
        <Heading className={Heading === "h2" ? sectionTitleClassName : "text-base font-bold text-ink"}>{title}</Heading>
        {description && <p className="mt-1 max-w-3xl text-sm text-ink/60">{description}</p>}
      </div>
      {actions && <div className="flex min-w-0 flex-wrap items-center gap-2 sm:justify-end">{actions}</div>}
    </div>
  );
}

export function Detail({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return <div className={`min-w-0 ${className}`}><dt className={labelClassName}>{label}</dt><dd className="mt-1 wrap-anywhere text-sm font-semibold text-ink">{children}</dd></div>;
}

/** Rounded card that scrolls a wide table horizontally instead of breaking the page layout. */
export function TableCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`min-w-0 max-w-full overflow-hidden rounded-2xl border border-border ${className}`}><div className="relative overflow-x-auto overscroll-x-contain rates-scrollable">{children}</div></div>;
}

export const tableHeadRowClassName = "border-b border-border bg-field/60 text-[11px] font-bold uppercase tracking-wider text-ink/55";

export function Pager({ summary, previousLabel = "Previous", nextLabel = "Next", onPrevious, onNext, previousDisabled, nextDisabled }: {
  summary?: ReactNode;
  previousLabel?: string;
  nextLabel?: string;
  onPrevious: () => void;
  onNext: () => void;
  previousDisabled: boolean;
  nextDisabled: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-ink/60">{summary}</p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" disabled={previousDisabled} onClick={onPrevious}>{previousLabel}</Button>
        <Button variant="secondary" disabled={nextDisabled} onClick={onNext}>{nextLabel}</Button>
      </div>
    </div>
  );
}

/** Accordion row used inside a detail card. Content stays mounted while collapsed so form state survives. */
export function CollapsibleSection({ title, ariaLabel, badge, actions, defaultOpen = false, open: controlledOpen, onOpenChange, children }: {
  title: ReactNode;
  ariaLabel?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  const [inner, setInner] = useState(defaultOpen);
  const open = controlledOpen ?? inner;
  const id = useId();

  return (
    <section aria-label={ariaLabel} className="min-w-0 border-t border-border">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          <h3 className="min-w-0">
            <button
              type="button"
              aria-expanded={open}
              aria-controls={id}
              onClick={() => {
                if (controlledOpen === undefined) setInner(!open);
                onOpenChange?.(!open);
              }}
              className={`flex cursor-pointer items-center gap-2.5 rounded-lg py-1 pr-2 text-left text-sm font-bold text-ink hover:text-ink/70 ${focusRingClassName}`}
            >
              <HiChevronRight aria-hidden="true" className={`h-4 w-4 shrink-0 text-ink/50 transition-transform duration-200 ${open ? "rotate-90" : ""}`} />
              {title}
            </button>
          </h3>
          {badge}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div id={id} hidden={!open} className="min-w-0 px-5 pb-6 sm:px-6">{children}</div>
    </section>
  );
}

export function Timeline({ children, ariaLabel }: { children: ReactNode; ariaLabel?: string }) {
  return <ol aria-label={ariaLabel} className="min-w-0 space-y-4 border-l border-border pl-5">{children}</ol>;
}

export function TimelineItem({ title, meta, children }: { title: ReactNode; meta?: ReactNode; children?: ReactNode }) {
  return (
    <li className="relative min-w-0 text-sm wrap-anywhere">
      {/* Centred on the list's left rule: pl-5 (1.25rem) plus half the dot (0.25rem). */}
      <span aria-hidden="true" style={{ left: "-1.5rem" }} className="absolute top-1.5 h-2 w-2 rounded-full bg-ink/40 ring-4 ring-surface" />
      <p className="font-semibold text-ink">{title}</p>
      {meta && <p className="mt-0.5 text-xs text-ink/60">{meta}</p>}
      {children && <div className="mt-1 space-y-1 text-ink/75">{children}</div>}
    </li>
  );
}

/* ---------- Clients ---------- */

const emptyClients: Awaited<ReturnType<typeof listClients>> = [];

export function useBillingClients() {
  const canList = usePermission(PERMISSIONS.CLIENT_READ);
  const [clients, setClients] = useState(emptyClients);

  useEffect(() => {
    if (!canList) return;
    let active = true;
    // Every page: a firm with more than 100 clients otherwise saw raw client IDs beside matters.
    (async () => {
      const all: Awaited<ReturnType<typeof listClients>> = [];
      for (let page = 0; page < 20; page += 1) {
        const batch = await listClients({ page, size: 100, sort: "name,asc" });
        all.push(...batch);
        if (batch.length < 100) break;
      }
      return all;
    })().then(
      (result) => { if (active) setClients(result); },
      () => { if (active) setClients(emptyClients); },
    );
    return () => { active = false; };
  }, [canList]);

  return canList ? clients : emptyClients;
}

/**
 * Client picker. Uses the shared dropdown when the client list is available and the current
 * value is one of its entries; falls back to a free-text ID input otherwise (no list access,
 * a client beyond the loaded page, or the user choosing to type an ID).
 */
export function ClientField({ clients, defaultValue, value, readOnly, onChange }: {
  clients: ReturnType<typeof useBillingClients>;
  defaultValue?: string;
  value?: string;
  readOnly?: boolean;
  onChange?: (value: string) => void;
}) {
  const [inner, setInner] = useState(defaultValue ?? "");
  const [manual, setManual] = useState(false);
  const current = value ?? inner;
  const known = clients.some((client) => client.uid === current);
  const showSelect = clients.length > 0 && !manual && (current === "" || known);
  const update = (next: string) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  const switchClassName = `w-fit cursor-pointer rounded-sm pl-1 text-xs font-semibold text-ink/60 underline underline-offset-4 hover:text-ink ${focusRingClassName}`;

  if (showSelect) {
    return (
      <div className="flex min-w-0 flex-col gap-1.5">
        <SelectField
          label="Client profile"
          name="clientProfileUid"
          required
          readOnly={readOnly}
          value={current}
          onChange={update}
          placeholder="Choose a client"
          options={clients.map((client) => ({ value: client.uid, label: client.name, description: client.uid }))}
        />
        {!readOnly && <button type="button" className={switchClassName} onClick={() => setManual(true)}>Enter a client ID instead</button>}
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Field label="Client profile">
        <Input name="clientProfileUid" value={current} readOnly={readOnly} onChange={(event) => update(event.currentTarget.value)} placeholder="Enter the client profile ID" autoComplete="off" required />
      </Field>
      {!readOnly && clients.length > 0 && <button type="button" className={switchClassName} onClick={() => { if (!known) update(""); setManual(false); }}>Choose from the client list</button>}
    </div>
  );
}
