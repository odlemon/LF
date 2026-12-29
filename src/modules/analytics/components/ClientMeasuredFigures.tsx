"use client";

import { useState } from "react";
import { PeriodFilter, defaultPeriod } from "./PeriodFilter";
import { MeasuredOutcomesSection } from "./MeasuredOutcomesSection";
import { NegotiatedRatesCard } from "@/modules/commercial-billing/variance/NegotiatedRatesCard";
import type { PeriodParams } from "@/modules/analytics/types";

/** Both client measures share the selected UTC check-receipt period. */
export function ClientMeasuredFigures({ clientProfileUid, canSeeMeasured }: {
  clientProfileUid: string; canSeeMeasured: boolean;
}) {
  const [period, setPeriod] = useState<PeriodParams>(defaultPeriod);
  return <>
    <div className="space-y-2">
      <p className="text-sm font-semibold text-ink">Billing confidence period · UTC</p>
      <PeriodFilter period={period} onChange={setPeriod} />
    </div>
    <NegotiatedRatesCard clientProfileUid={clientProfileUid} period={period} />
    {canSeeMeasured && <MeasuredOutcomesSection clientProfileUid={clientProfileUid} period={period} compact />}
  </>;
}
