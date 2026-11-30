"use client";

import { useCallback, useEffect, useState } from "react";
import { PortalAtmosphere, PortalPageHeader } from "@/modules/client-portal/PortalChrome";
import { Badge } from "@/components/ui/Badge";
import type { BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { NEED_LABELS, decidePortalItem, formatMoney, getPortalApprovals, getPortalRates } from "@/lib/api/modules/clientApprovals.api";
import type { ItemStatus, PortalItem, PortalRequest } from "@/lib/api/modules/clientApprovals.api";
import { formatDate } from "@/lib/utils/format";

const card = "min-w-0 rounded-[2rem] border border-border/70 bg-surface p-5 sm:p-6";
const VARIANT: Record<ItemStatus, BadgeVariant> = { SENT: "info", APPROVED: "success", DECLINED: "error", EXPIRED: "warning" };
const STATUS_TEXT: Record<ItemStatus, string> = { SENT: "Awaiting you", APPROVED: "Approved", DECLINED: "Declined", EXPIRED: "Expired" };

export default function PortalApprovalsPage() {
  const [data, setData] = useState<PortalRequest[]>();
  const [error, setError] = useState<string>();
  const load = useCallback(() => {
    getPortalApprovals().then(setData, () => setError("Approval requests could not be loaded."));
  }, []);
  useEffect(load, [load]);
  // The firm's grade names, so "ASSOC" reads "Associate" as it does on the rates page. A grade the firm does not
  // list is shown as sent.
  const [gradeNames, setGradeNames] = useState<Record<string, string>>({});
  useEffect(() => {
    getPortalRates().then(
      (rates) => setGradeNames(Object.fromEntries((rates.grades ?? []).map((g) => [g.code.toUpperCase(), g.name]))),
      () => undefined,
    );
  }, []);
  const gradeName = (grade?: string | null) => (grade ? gradeNames[grade.toUpperCase()] ?? grade : grade);
  const waiting = data?.flatMap((r) => r.items).filter((i) => i.status === "SENT").length ?? 0;

  return (
    <PortalAtmosphere>
      <div className="mx-auto w-full min-w-0 max-w-5xl space-y-6 px-4 py-6 sm:px-8 sm:py-8">
        <PortalPageHeader eyebrow="Approvals" title={waiting ? `${waiting} waiting for your answer` : "Approval requests"}
          description="Before bills are drafted, your firm asks here when someone outside the agreed team worked on a matter, or a rate is above what you agreed." />
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!data && !error && <div className="h-40 animate-pulse rounded-[2rem] bg-field" />}
        {data?.length === 0 && <section className={card}><p className="text-sm text-ink/60">Nothing needs your approval.</p></section>}
        {data?.map((r) => (
          <section key={r.uid} className={card}>
            <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
              <h2 className="min-w-0 truncate text-base font-semibold text-ink">Matter {r.matterReference}</h2>
              <p className="text-xs tabular-nums text-ink/60">Answer by {formatDate(r.dueOn)}</p>
            </div>
            {r.messageFromFirm && <p className="mt-2 break-words text-sm text-ink/70">{r.messageFromFirm}</p>}
            <ul className="mt-4 flex min-w-0 flex-col gap-3">
              {r.items.map((item) => <ItemCard key={item.uid} item={item} gradeName={gradeName} onAnswered={load} />)}
            </ul>
          </section>
        ))}
      </div>
    </PortalAtmosphere>
  );
}

function ItemCard({ item, gradeName, onAnswered }: {
  item: PortalItem;
  gradeName: (grade?: string | null) => string | null | undefined;
  onAnswered: () => void;
}) {
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function answer(decision: "APPROVED" | "DECLINED") {
    setBusy(true);
    setError(undefined);
    try {
      await decidePortalItem(item.uid, decision, comment.trim() || undefined);
      onAnswered();
    } catch {
      setError("Your answer could not be saved. It may already have been answered or expired.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="min-w-0 rounded-2xl border border-border p-4">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 text-sm text-ink">
          <span className="font-semibold">{item.timekeeperName ?? item.timekeeperId}</span>
          {item.grade && <span className="text-ink/60"> · {gradeName(item.grade)}</span>}
        </p>
        <Badge variant={VARIANT[item.status]}>{STATUS_TEXT[item.status]}</Badge>
      </div>
      <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-ink/60">{NEED_LABELS[item.needType]}</p>
      <dl className="mt-3 grid min-w-0 grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div className="min-w-0"><dt className="text-[10px] uppercase text-ink/55">Proposed rate</dt><dd className="font-semibold tabular-nums">{formatMoney(item.proposedRate, item.currency)}</dd></div>
        <div className="min-w-0"><dt className="text-[10px] uppercase text-ink/55">Agreed rate</dt><dd className="tabular-nums">{formatMoney(item.agreedRate, item.currency)}</dd></div>
        <div className="min-w-0"><dt className="text-[10px] uppercase text-ink/55">Hours</dt><dd className="tabular-nums">{item.hours}</dd></div>
        <div className="min-w-0"><dt className="text-[10px] uppercase text-ink/55">Work dates</dt><dd className="tabular-nums">{item.workFrom === item.workTo ? formatDate(item.workFrom) : `${formatDate(item.workFrom)} – ${formatDate(item.workTo)}`}</dd></div>
      </dl>
      {item.clientComment && <p className="mt-2 break-words text-xs text-ink/70">Your comment: {item.clientComment}</p>}
      {item.status === "SENT" && (
        <div className="mt-3 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
          <input aria-label="Comment" placeholder="Comment (optional)" value={comment} maxLength={2000}
            onChange={(e) => setComment(e.target.value)}
            className="h-9 min-w-0 flex-1 rounded-full border border-border bg-field px-4 text-sm text-ink" />
          <div className="flex gap-2">
            <Button className="h-9" disabled={busy} onClick={() => void answer("APPROVED")}>Approve</Button>
            <Button variant="secondary" className="h-9" disabled={busy} onClick={() => void answer("DECLINED")}>Decline</Button>
          </div>
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </li>
  );
}
