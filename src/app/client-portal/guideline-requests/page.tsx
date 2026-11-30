"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { PortalAtmosphere, PortalPageHeader } from "@/modules/client-portal/PortalChrome";
import {
  answerPortalGuidelineRequest, listPortalGuidelineRequests, uploadPortalGuidelineDocument,
} from "@/lib/api/modules/clientApprovals.api";
import type { PortalGuidelineRequest } from "@/lib/api/modules/clientApprovals.api";
import { formatDate as sharedFormatDate } from "@/lib/utils/format";

const card = "min-w-0 rounded-[2rem] border border-border/70 bg-surface p-5 sm:p-6";
const label = "text-[10px] font-bold uppercase tracking-[0.12em] text-ink/60";

const STATUS_LABEL: Record<PortalGuidelineRequest["status"], string> = {
  SENT: "Awaiting your reply",
  RESPONSE_RECEIVED: "Answer received",
  DOCUMENT_RECEIVED: "Guidelines received",
  CLOSED: "Complete",
};

function errorMessage(error: unknown, fallback: string) {
  const data = (error as { response?: { data?: { message?: unknown } } })?.response?.data;
  return typeof data?.message === "string" ? data.message : fallback;
}

export default function PortalGuidelineRequestsPage() {
  const [data, setData] = useState<PortalGuidelineRequest[]>();
  const [error, setError] = useState<string>();

  const load = useCallback(() => {
    listPortalGuidelineRequests().then(setData, () => setError("Your guideline requests could not be loaded."));
  }, []);
  useEffect(load, [load]);

  return (
    <PortalAtmosphere>
      <div className="mx-auto w-full min-w-0 max-w-5xl space-y-6 px-4 py-6 sm:px-8 sm:py-8">
        <PortalPageHeader eyebrow="Billing guidelines" title="Guideline requests"
          description="Your firm has asked for your current outside counsel billing guidelines. Upload the PDF, or tell us if none apply." />
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!data && !error && <div className="h-40 animate-pulse rounded-[2rem] bg-field" />}
        {data?.length === 0 && (
          <section className={card}><p className="text-sm text-ink/60">There are no guideline requests for your organisation.</p></section>
        )}
        {data?.map((request) => <RequestCard key={request.uid} request={request} onChanged={load} />)}
      </div>
    </PortalAtmosphere>
  );
}

function RequestCard({ request, onChanged }: { request: PortalGuidelineRequest; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [openEnded, setOpenEnded] = useState(false);

  async function run(work: () => Promise<unknown>, fallback: string) {
    setBusy(true);
    setError(undefined);
    try {
      await work();
      onChanged();
    } catch (failure) {
      setError(errorMessage(failure, fallback));
    } finally {
      setBusy(false);
    }
  }

  function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setError("Choose the guidelines PDF to upload.");
      return;
    }
    const from = String(form.get("coverageFrom") ?? "") || undefined;
    const to = openEnded ? undefined : String(form.get("coverageTo") ?? "") || undefined;
    void run(() => uploadPortalGuidelineDocument(request.uid, file, from, to, openEnded), "The document could not be uploaded.");
  }

  function answer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = String(new FormData(event.currentTarget).get("response") ?? "").trim();
    if (!response) {
      setError("Enter your answer.");
      return;
    }
    void run(() => answerPortalGuidelineRequest(request.uid, response), "Your answer could not be sent.");
  }

  return (
    <section className={card}>
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0">
          <p className={label}>{STATUS_LABEL[request.status]}</p>
          <h2 className="mt-1 text-base font-semibold text-ink">Billing guidelines request</h2>
        </div>
        <p className="text-xs tabular-nums text-ink/60">
          Requested {sharedFormatDate(request.requestedAt)}{request.dueOn ? ` · due ${sharedFormatDate(request.dueOn)}` : ""}
        </p>
      </div>
      {request.clientResponse && <p className="mt-4 text-sm text-ink/80">Your answer: {request.clientResponse}</p>}
      {request.documentReceived && (
        <p className="mt-2 text-sm text-ink/80">
          Guidelines received{request.coverageFrom ? `, covering ${sharedFormatDate(request.coverageFrom)} to ${request.coverageTo ? sharedFormatDate(request.coverageTo) : "no end date"}` : ""}.
        </p>
      )}
      {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
      {!request.documentReceived && request.status !== "CLOSED" && (
        <div className="mt-5 grid min-w-0 gap-5 lg:grid-cols-2">
          <form onSubmit={upload} className="min-w-0 space-y-3 rounded-2xl bg-field/60 p-4">
            <p className={label}>Upload your guidelines</p>
            <fieldset disabled={busy} className="space-y-3">
              <Input name="file" type="file" accept="application/pdf,.pdf" aria-label="Guidelines PDF" required />
              <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="min-w-0 text-xs text-ink/60">In force from<Input name="coverageFrom" type="date" /></label>
                <label className="min-w-0 text-xs text-ink/60">Until<Input name="coverageTo" type="date" disabled={openEnded} /></label>
              </div>
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" className="size-4 accent-ink" checked={openEnded} onChange={(e) => setOpenEnded(e.target.checked)} />
                No end date
              </label>
              <p className="text-xs text-ink/60">Leave the dates blank if you are not sure; your firm will confirm them with you.</p>
              <Button type="submit" loading={busy}>Upload PDF</Button>
            </fieldset>
          </form>
          {request.status === "SENT" && (
            <form onSubmit={answer} className="min-w-0 space-y-3 rounded-2xl bg-field/60 p-4">
              <p className={label}>Or answer in words</p>
              <fieldset disabled={busy} className="space-y-3">
                <Textarea name="response" rows={4} maxLength={4000} placeholder="For example: we have no billing guidelines for this work." aria-label="Your answer" />
                <Button type="submit" variant="secondary" loading={busy}>Send answer</Button>
              </fieldset>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
