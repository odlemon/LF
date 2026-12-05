"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { HiOutlinePrinter, HiX } from "react-icons/hi";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { usePermission } from "@/hooks/usePermission";
import { formatDateTime } from "@/lib/utils/format";
import { PERMISSIONS } from "@/lib/utils/permissions";
import * as negotiationApi from "../api";
import type { EngagementPack } from "../types";
import { engagementSendPlan, packLoadFailure } from "../utils";
import { EngagementPackTeam } from "./EngagementPackTeam";
import {
  EngagementPackDocument,
  EngagementPackStatusBadge,
} from "./EngagementPackDocument";
import { useDialog } from "@/components/ui/useDialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { apiErrorMessage, apiErrorStatus } from "@/lib/apiError";

interface Props {
  negotiationUid: string;
  open: boolean;
  onClose: () => void;
  /** Firm can generate/send; portal is view + optional acknowledge */
  mode: "firm" | "portal";
  onAcknowledged?: () => void;
}

function RatebookHandoff({ negotiationUid }: { negotiationUid: string }) {
  const canReadRatebook = usePermission(PERMISSIONS.RATEBOOK_READ);
  const canWriteRatebook = usePermission(PERMISSIONS.RATEBOOK_WRITE);
  const canReadNegotiation = usePermission(PERMISSIONS.NEGOTIATION_READ);
  if (!canReadRatebook || !canWriteRatebook || !canReadNegotiation) return null;

  return (
    <Link
      href={{ pathname: "/commercial-billing", query: { view: "ratebook", engagement: negotiationUid } }}
      className="inline-flex rounded-full bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-hover"
    >
      Open in Ratebook
    </Link>
  );
}

export function EngagementPackWorkspace({
  negotiationUid,
  open,
  onClose,
  mode,
  onAcknowledged,
}: Props) {
  const [pack, setPack] = useState<EngagementPack | null>(null);
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState(false);
  const [section, setSection] = useState<"letter" | "schedule" | "team">("letter");
  const [missing, setMissing] = useState(false);
  // Set when the pack could not be read for a reason other than "there is none yet" (403, 500…).
  const [loadError, setLoadError] = useState<string | null>(null);
  const [governingLaw, setGoverningLaw] = useState("");
  const [firmAddress, setFirmAddress] = useState("");

  // The review inputs mirror the pack's saved terms whenever a pack is generated or reviewed (load sets them inline).
  const showPack = (p: EngagementPack) => {
    setPack(p);
    setGoverningLaw(p.governingLaw || "");
    setFirmAddress(p.firmAddress || "");
  };

  // Enter the loading state each time the pack is (re)opened (adjusting state during render).
  const loadKey = open ? `${negotiationUid}|${mode}` : null;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  if (loadedKey !== loadKey) {
    setLoadedKey(loadKey);
    if (loadKey) {
      setLoading(true);
      setMissing(false);
      setLoadError(null);
    }
  }

  useEffect(() => {
    if (!open) return;
    (mode === "firm"
      ? negotiationApi.getEngagementPack(negotiationUid)
      : negotiationApi.getPortalEngagementPack(negotiationUid)
    )
      .then((p) => {
        setPack(p);
        setGoverningLaw(p.governingLaw || "");
        setFirmAddress(p.firmAddress || "");
      })
      .catch((err: unknown) => {
        setPack(null);
        const failure = packLoadFailure(apiErrorStatus(err));
        if (failure === "missing") {
          setMissing(true);
        } else if (failure === "forbidden") {
          setLoadError(
            mode === "firm"
              ? "You do not have access to this engagement pack. Ask an administrator for negotiation access."
              : "You do not have access to this engagement pack."
          );
        } else {
          setLoadError(apiErrorMessage(err, "The engagement pack could not be loaded."));
        }
      })
      .finally(() => setLoading(false));
  }, [open, negotiationUid, mode]);

  const { titleId, dialogProps } = useDialog(open, onClose);

  if (!open) return null;

  const generate = async () => {
    setActing(true);
    try {
      const p = await negotiationApi.generateEngagementPack(negotiationUid);
      showPack(p);
      setMissing(false);
      toast.success(
        pack ? "Engagement pack regenerated" : "Engagement pack generated"
      );
    } catch (err: unknown) {
      const e = err as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      toast.error(
        e.response?.data?.message || e.message || "Could not generate pack"
      );
    } finally {
      setActing(false);
    }
  };

  const sendPlan = engagementSendPlan(pack ?? {}, governingLaw, firmAddress);

  const saveReviewedTerms = async () => {
    setActing(true);
    try {
      const p = await negotiationApi.updateEngagementPackTerms(negotiationUid, {
        governingLaw: governingLaw.trim(),
        firmAddress: firmAddress.trim(),
      });
      showPack(p);
      toast.success("Engagement terms saved as reviewed");
    } catch (err: unknown) {
      const e = err as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      toast.error(e.response?.data?.message || e.message || "Could not save reviewed terms");
    } finally {
      setActing(false);
    }
  };

  // One click sends. Edits that are not saved yet are saved as reviewed first, so Send never
  // depends on a re-render after "Save reviewed terms" to become usable.
  const send = async () => {
    if (sendPlan === "blocked") {
      toast.error("Enter the governing law and firm address before sending");
      return;
    }
    setActing(true);
    try {
      if (sendPlan === "save-then-send") {
        const reviewed = await negotiationApi.updateEngagementPackTerms(negotiationUid, {
          governingLaw: governingLaw.trim(),
          firmAddress: firmAddress.trim(),
        });
        showPack(reviewed);
      }
      const p = await negotiationApi.sendEngagementPack(negotiationUid);
      setPack(p);
      toast.success("Engagement pack sent to client");
    } catch (err: unknown) {
      toast.error(apiErrorMessage(err, "Could not send pack"));
    } finally {
      setActing(false);
    }
  };

  const acknowledge = async () => {
    setActing(true);
    try {
      const p = await negotiationApi.acknowledgeEngagementPack(negotiationUid);
      setPack(p);
      toast.success("Engagement acknowledged");
      onAcknowledged?.();
    } catch (err: unknown) {
      const e = err as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      toast.error(
        e.response?.data?.message || e.message || "Could not acknowledge"
      );
    } finally {
      setActing(false);
    }
  };

  return (
    <div {...dialogProps} className="fixed inset-0 z-50 flex flex-col bg-canvas/95 backdrop-blur-[2px] focus:outline-none">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-surface/95 px-4 py-3 sm:px-6 print:hidden">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id={titleId} className="text-base font-semibold tracking-tight text-ink">
              Engagement pack
            </h2>
            {pack && <EngagementPackStatusBadge status={pack.status} />}
          </div>
          <p className="mt-0.5 truncate text-xs text-ink/60">
            {pack?.matterTitle || "Letter of engagement and fee schedule"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {mode === "firm" && !loadError && (missing || !pack) && (
            <Button variant="cta" loading={acting} onClick={generate}>
              Generate pack
            </Button>
          )}
          {mode === "firm" && pack?.status === "DRAFT" && (
            <>
              <Button variant="secondary" loading={acting} onClick={generate}>
                Regenerate
              </Button>
              <Button variant="cta" loading={acting} disabled={sendPlan === "blocked"} onClick={send}>
                Send to client
              </Button>
            </>
          )}
          {mode === "firm" && pack?.status === "ACKNOWLEDGED" && <RatebookHandoff negotiationUid={negotiationUid} />}
          {mode === "portal" && pack?.status === "SENT" && (
            <Button variant="cta" loading={acting} onClick={acknowledge}>
              Acknowledge rates and team
            </Button>
          )}
          {pack && (
            <Button
              variant="secondary"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5"
            >
              <HiOutlinePrinter className="h-4 w-4" />
              Print
            </Button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-ink/60 hover:bg-hover hover:text-ink"
            aria-label="Close"
          >
            <HiX className="h-5 w-5" />
          </button>
        </div>
      </div>

      {pack && (
        <div className="flex shrink-0 justify-center border-b border-border/50 bg-surface/80 px-4 py-2 print:hidden">
          <Tabs
            tabs={[
              { id: "letter", label: "Engagement letter" },
              { id: "schedule", label: "Fee schedule" },
              { id: "team", label: "Approved team" },
            ]}
            activeId={section}
            onChange={setSection}
          />
        </div>
      )}

      {mode === "firm" && pack?.status === "DRAFT" && (
        <section className="shrink-0 border-b border-border/60 bg-surface px-4 py-4 sm:px-6 print:hidden">
          <div className="mx-auto grid max-w-[900px] gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <p className="text-sm font-semibold text-ink">Review the engagement terms before sending</p>
              <p className="mt-1 text-xs leading-relaxed text-ink/60">
                The governing law below applies to this engagement letter. Check it separately from the law governing the transaction documents. Confirm the firm office address shown in the letter as well.
              </p>
            </div>
            <label className="text-xs font-semibold text-ink/70">
              Governing law
              <input
                value={governingLaw}
                onChange={(e) => setGoverningLaw(e.target.value)}
                maxLength={200}
                placeholder="For example, England and Wales"
                className="mt-1.5 h-10 w-full rounded-xl border border-border bg-field px-3 text-sm font-normal text-ink outline-none focus:ring-2 focus:ring-primary/15"
              />
            </label>
            <label className="text-xs font-semibold text-ink/70">
              Firm office address in the letter
              <input
                value={firmAddress}
                onChange={(e) => setFirmAddress(e.target.value)}
                maxLength={2000}
                className="mt-1.5 h-10 w-full rounded-xl border border-border bg-field px-3 text-sm font-normal text-ink outline-none focus:ring-2 focus:ring-primary/15"
              />
            </label>
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-ink/55">
                {pack.termsReviewedAt
                  ? `Reviewed${pack.termsReviewedByEmail ? ` by ${pack.termsReviewedByEmail}` : ""} on ${formatDateTime(pack.termsReviewedAt)}. Save again after changing either field.`
                  : "Sending saves these values as reviewed. Check both before you send."}
              </p>
              <Button
                variant="secondary"
                loading={acting}
                disabled={!governingLaw.trim() || !firmAddress.trim()}
                onClick={saveReviewedTerms}
              >
                Save reviewed terms
              </Button>
            </div>
          </div>
        </section>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto bg-[linear-gradient(180deg,#e8e4dc_0%,#d9d4cb_100%)] px-3 py-6 sm:px-6 sm:py-10 print:bg-white print:p-0">
        {loading ? (
          <div role="status" aria-busy="true" className="mx-auto w-full max-w-[720px] rounded-sm bg-surface p-8 shadow-sm sm:p-12">
            <span className="sr-only">Loading engagement pack</span>
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="mt-3 h-3 w-1/3" />
            <div className="mt-10 space-y-3">
              {Array.from({ length: 9 }).map((_, i) => (
                <Skeleton key={i} className={`h-3.5 ${i % 4 === 3 ? "w-3/5" : "w-full"}`} />
              ))}
            </div>
          </div>
        ) : loadError ? (
          <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-2 py-24 text-center">
            <p className="text-sm font-semibold text-ink">Engagement pack unavailable</p>
            <p className="text-sm text-ink/60">{loadError}</p>
          </div>
        ) : pack ? (
          <div className="print:block">
            {mode === "portal" && pack.status === "ACKNOWLEDGED" && (
              <p className="mx-auto mb-4 max-w-[720px] text-center text-xs font-medium text-ink/60 print:hidden">
                You acknowledged this engagement
                {pack.acknowledgedAt
                  ? ` on ${formatDateTime(pack.acknowledgedAt)}`
                  : ""}
                .
              </p>
            )}
            {section === "team" ? (
              <EngagementPackTeam pack={pack} editable={mode === "firm" && pack.status === "DRAFT"} onSaved={setPack} />
            ) : (
              <EngagementPackDocument pack={pack} section={section} />
            )}
            {/* Print both sections */}
            <div className="hidden print:block">
              {section !== "letter" && (
                <EngagementPackDocument pack={pack} section="letter" />
              )}
              {section !== "schedule" && (
                <div className="mt-10">
                  <EngagementPackDocument pack={pack} section="schedule" />
                </div>
              )}
              {section !== "team" && (
                <div className="mt-10">
                  <EngagementPackTeam pack={pack} editable={false} onSaved={setPack} />
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-24 text-center">
            <p className="text-sm text-ink/60">
              {mode === "firm"
                ? "No engagement pack yet. Generate a letter and fee schedule from the agreed rates."
                : "The firm has not sent an engagement pack for this matter yet."}
            </p>
            {mode === "firm" && (
              <Button variant="cta" loading={acting} onClick={generate}>
                Generate engagement pack
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
