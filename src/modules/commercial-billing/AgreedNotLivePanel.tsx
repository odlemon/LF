"use client";

import Link from "next/link";
import { useEffect } from "react";
import { getAgreedNotLiveReport, type AgreedNotLiveReport } from "@/lib/api/modules/ratebook.api";
import { formatDate, formatYearMonth } from "@/lib/utils/format";
import {
  EmptyNote,
  PanelHeader,
  QueryFeedback,
  TableCard,
  labelClassName,
  linkClassName,
  numericTdClassName,
  panelClassName,
  tableHeadRowClassName,
  tdClassName,
  thClassName,
  useBillingQuery,
} from "./billing-ui";
import { PersonName } from "./PersonName";

function days(value: number | null | undefined) {
  if (value === null || value === undefined) return "–";
  return `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 1 })}d`;
}

function agreementHref(agreement: string) {
  return { pathname: "/commercial-billing", query: { view: "ratebook", agreement } };
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0 rounded-2xl border border-border bg-field/40 p-4">
      <p className={labelClassName}>{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-ink">{value}</p>
      {note && <p className="mt-0.5 text-xs text-ink/60">{note}</p>}
    </div>
  );
}

/**
 * PTP-3.11: agreements the client has agreed that are not yet live in billing, oldest first, and how long
 * agreements have taken to go live. Waiting past the threshold is "stuck" and the rates team is reminded.
 */
export function AgreedNotLivePanel({ refreshKey = 0 }: { refreshKey?: number }) {
  const report = useBillingQuery(getAgreedNotLiveReport);
  const reload = report.reload;
  useEffect(() => {
    if (refreshKey > 0) reload();
  }, [refreshKey, reload]);
  const data: AgreedNotLiveReport | undefined = report.data;

  return (
    <section className={`${panelClassName} space-y-4`} aria-labelledby="agreed-not-live-title">
      <PanelHeader
        eyebrow="Agreed to live"
        title={<span id="agreed-not-live-title">Agreed, not yet live</span>}
        description="Rates the client has agreed that billing cannot use until a second person confirms them loaded into the PMS."
      />
      <QueryFeedback {...report} />
      {data && (
        <>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Waiting" value={String(data.waiting)} note={data.oldestWaitingDays === null ? undefined : `oldest ${days(data.oldestWaitingDays)}`} />
            <Stat label={`Stuck over ${data.stuckAfterDays} days`} value={String(data.stuck)} />
            <Stat label="Median time to live" value={days(data.timeToLive.medianDays)} note={`${data.timeToLive.activated} went live in ${data.windowMonths} months`} />
            <Stat label="90th percentile" value={days(data.timeToLive.p90Days)} note={data.timeToLive.maxDays === null ? undefined : `longest ${days(data.timeToLive.maxDays)}`} />
          </div>
          {data.items.length === 0 ? (
            <EmptyNote>Every agreed agreement is live.</EmptyNote>
          ) : (
            <TableCard>
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className={tableHeadRowClassName}>
                    <th scope="col" className={thClassName}>Client and matter</th>
                    <th scope="col" className={thClassName}>Agreed</th>
                    <th scope="col" className={thClassName}>Agreed by</th>
                    <th scope="col" className={`${thClassName} text-right`}>Waiting</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.items.map((item) => (
                    <tr key={item.agreementUid} className="hover:bg-field/50">
                      <td className={tdClassName}>
                        <Link href={agreementHref(item.agreementUid)} scroll={false} className={linkClassName}>
                          {item.clientName ?? item.externalClientNumber ?? item.clientProfileUid} · {item.matterTitle || item.matterReference || "Matter pending"} · v{item.version}
                        </Link>
                        <span className="mt-0.5 block text-xs text-ink/60">
                          {item.currency}{item.amendment ? " · amendment" : ""}{item.source === "ENGAGEMENT_PACK" ? " · from engagement pack" : ""}
                        </span>
                      </td>
                      <td className={`${tdClassName} tabular-nums text-ink/80`}>{formatDate(item.agreedAt)}</td>
                      <td className={`${tdClassName} text-ink/80`}><PersonName uid={item.agreedBy} /></td>
                      <td className={numericTdClassName}>
                        <span className={item.stuck ? "rounded-md bg-ink px-2 py-0.5 text-xs font-bold text-on-primary" : "font-semibold text-ink"}>
                          {item.daysWaiting} {item.daysWaiting === 1 ? "day" : "days"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableCard>
          )}
          {data.byMonth.length > 0 && (
            <div className="min-w-0">
              <p className={labelClassName}>Median time to live by month</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {data.byMonth.map((month) => (
                  <li key={month.month} className="rounded-full border border-border px-3 py-1 text-xs tabular-nums text-ink">
                    <span className="font-semibold">{formatYearMonth(month.month)}</span> · {days(month.medianDays)} · {month.activated} live
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
