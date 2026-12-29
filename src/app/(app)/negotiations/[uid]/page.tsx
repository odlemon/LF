"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  HiArrowLeft,
  HiOutlineChatAlt2,
  HiOutlineDocumentText,
} from "react-icons/hi";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { Textarea } from "@/components/ui/Input";
import { useAuth } from "@/hooks/useAuth";
import { hasAnyPermission } from "@/lib/utils/permissions";
import { Badge } from "@/components/ui/Badge";
import { AuditTrailPanel } from "@/components/shared/AuditTrailPanel";
import * as negotiationApi from "@/modules/negotiation/api";
import { FirmAdvisorWorkspace } from "@/modules/negotiation/components/FirmAdvisorWorkspace";
import { NegotiationRoundTimeline } from "@/modules/negotiation/components/NegotiationRoundTimeline";
import { NegotiationStatusBadge } from "@/modules/negotiation/components/NegotiationStatusBadge";
import { OfferCompareRail } from "@/modules/negotiation/components/OfferCompareRail";
import { RateCardEditor } from "@/modules/negotiation/components/RateCardEditor";
import { RateIntelligencePanel } from "@/modules/negotiation/components/RateIntelligencePanel";
import Link from "next/link";
import { routedPricingRequestLink } from "@/modules/commercial-billing/clientRateRequestLink";
import { analyticsApi } from "@/lib/api/modules/analytics.api";
import type { NegotiationRateIntelligence } from "@/modules/analytics/types";
import { AgreementStatusList } from "@/modules/commercial-billing/AgreementStatusList";
import type {
  EngagementPack,
  NegotiationDetail,
  RateLevelDraft,
} from "@/modules/negotiation/types";
import {
  aggregateRateLevels,
  commercialOffers,
  formatMoney,
  isOpenStatus,
  latestClientRound,
  latestCommercialOffer,
  latestRound,
  linesFromRateDrafts,
  openingOffer,
} from "@/modules/negotiation/utils";

import {
  MAX_COMMENT_LENGTH,
  isTodayOrLater,
  serverErrorLines,
  todayIsoDate,
  validateCounter,
  validateRejectReason,
} from "@/modules/negotiation/validation";

type RailTab = "rates" | "history";

export default function NegotiationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const uid = params.uid as string;
  const { user } = useAuth();
  const canUpdateNegotiation =
    hasAnyPermission(user?.permissions, ["NEGOTIATION_UPDATE", "SCENARIO_APPROVE"]) ||
    (user?.roles || []).some((r) => ["ADMIN", "SUPER_ADMIN", "PARTNER"].includes(r));

  const [detail, setDetail] = useState<NegotiationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [comment, setComment] = useState("");
  const [drafts, setDrafts] = useState<RateLevelDraft[]>([]);
  const [mode, setMode] = useState<"view" | "counter">("view");
  // Server or client-side problems with the last action, shown beside the form instead of only in a toast.
  const [actionErrors, setActionErrors] = useState<string[]>([]);
  const [extendOpen, setExtendOpen] = useState(false);
  const [extendDate, setExtendDate] = useState("");
  const [rail, setRail] = useState<RailTab>("rates");
  const [mobilePane, setMobilePane] = useState<"advisor" | "rates">("advisor");
  const [selectedRoundId, setSelectedRoundId] = useState<string | null>(null);
  const [pack, setPack] = useState<EngagementPack | null>(null);
  const [rateIntelligence, setRateIntelligence] =
    useState<NegotiationRateIntelligence | null>(null);
  // The uid whose rate intelligence request has settled; until it matches, the panel is loading.
  const [rateIntelligenceFor, setRateIntelligenceFor] = useState<string | null>(null);
  const rateIntelligenceLoading = rateIntelligenceFor !== uid;

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    analyticsApi
      .getNegotiationRateIntelligence(uid)
      .then((data) => {
        if (!cancelled) setRateIntelligence(data);
      })
      .catch(() => {
        // Analytics is supporting context, never a blocker: a user without ANALYTICS_READ,
        // or a firm with no history, simply sees the workspace without the panel.
        if (!cancelled) setRateIntelligence(null);
      })
      .finally(() => {
        if (!cancelled) setRateIntelligenceFor(uid);
      });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  // Applies a freshly fetched negotiation: selects the latest offer and, once agreed, loads the pack.
  const applyDetail = useCallback(
    async (n: NegotiationDetail) => {
      setDetail(n);
      const latest = latestCommercialOffer(n.rounds) || latestRound(n);
      setSelectedRoundId(latest?.id ?? null);
      setDrafts(aggregateRateLevels(latest?.lines || []));
      setMode("view");
      if (n.status === "CLIENT_APPROVED") {
        try {
          const p = await negotiationApi.getEngagementPack(uid);
          setPack(p);
        } catch {
          setPack(null);
        }
      } else {
        setPack(null);
      }
    },
    [uid]
  );

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!opts?.silent) setLoading(true);
      try {
        await applyDetail(await negotiationApi.getNegotiation(uid));
      } catch {
        if (!opts?.silent) setDetail(null);
        toast.error("Could not load negotiation");
      } finally {
        if (!opts?.silent) setLoading(false);
      }
    },
    [uid, applyDetail]
  );

  useEffect(() => {
    negotiationApi
      .getNegotiation(uid)
      .then(applyDetail)
      .catch(() => {
        setDetail(null);
        toast.error("Could not load negotiation");
      })
      .finally(() => setLoading(false));
  }, [uid, applyDetail]);

  // While the pack waits for the client, check it every 20 s (visible tab only) so the acknowledgement and the
  // agreement block appear without a reload. Stops as soon as the pack is no longer SENT.
  const packSent = detail?.status === "CLIENT_APPROVED" && pack?.status === "SENT";
  useEffect(() => {
    if (!packSent) return;
    let stopped = false;
    let inFlight = false;
    const check = async () => {
      if (stopped || inFlight || document.visibilityState === "hidden") return;
      inFlight = true;
      try {
        const p = await negotiationApi.getEngagementPack(uid);
        if (!stopped && p.status !== "SENT") setPack(p);
      } catch {
        // Keep what is on screen; the next tick tries again.
      } finally {
        inFlight = false;
      }
    };
    const timer = window.setInterval(() => void check(), 20_000);
    const onVisible = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [packSent, uid]);

  const [ownAgreementShown, setOwnAgreementShown] = useState(false);
  const onAgreements = useCallback(
    (list: { status: string }[]) => setOwnAgreementShown(list.some((a) => a.status !== "WITHDRAWN")),
    []
  );

  const last = useMemo(() => latestRound(detail), [detail]);
  const lastClient = useMemo(() => latestClientRound(detail), [detail]);
  const offers = useMemo(
    () => commercialOffers(detail?.rounds),
    [detail?.rounds]
  );
  const original = useMemo(
    () => openingOffer(detail?.rounds),
    [detail?.rounds]
  );
  const selectedOffer = useMemo(() => {
    if (!offers.length) return null;
    return offers.find((o) => o.id === selectedRoundId) || offers[offers.length - 1];
  }, [offers, selectedRoundId]);
  const open = isOpenStatus(detail?.status);
  const agreed = detail?.status === "CLIENT_APPROVED";
  const canAcceptClient =
    open && lastClient != null && last?.party === "CLIENT";
  const currency = detail?.currency || "USD";
  const deadlinePassed = detail?.responseDeadlinePassed === true;
  const negotiationPricingRequestUrl = detail
    ? routedPricingRequestLink(detail.ratesRouted === true, detail.pricingRequestUrl, detail.clientProfileUid)
    : null;

  const fail = (err: unknown, fallback: string) => {
    const lines = serverErrorLines(err, fallback);
    setActionErrors(lines);
    toast.error(lines.join(" "));
  };

  // Live check of the counter being edited, mirroring the server's rules so problems show before sending.
  const counterProblems = useMemo(() => {
    if (mode !== "counter" || !last) return [];
    return validateCounter({
      lines: linesFromRateDrafts(last.lines, drafts),
      comment,
      party: "FIRM",
    });
  }, [mode, last, drafts, comment]);
  const counterHasNoLines = mode === "counter" && (last?.lines?.length ?? 0) === 0;

  const submitExtension = async () => {
    if (!extendDate || !isTodayOrLater(extendDate)) {
      setActionErrors(["Pick a deadline that is today or later."]);
      return;
    }
    setActionErrors([]);
    setActing(true);
    try {
      const updated = await negotiationApi.extendDeadline(
        uid,
        new Date(`${extendDate}T23:59:59`).toISOString()
      );
      setDetail((d) => (d ? { ...d, ...updated, rounds: updated.rounds ?? d.rounds } : d));
      setExtendOpen(false);
      toast.success("Deadline extended");
    } catch (err: unknown) {
      fail(err, "Could not extend the deadline.");
    } finally {
      setActing(false);
    }
  };

  const selectOffer = (roundId: string) => {
    if (mode === "counter") return;
    setSelectedRoundId(roundId);
    const offer = offers.find((o) => o.id === roundId);
    if (offer) setDrafts(aggregateRateLevels(offer.lines || []));
  };

  const compareAgainst = useMemo(() => {
    if (mode === "counter") {
      return aggregateRateLevels(selectedOffer?.lines || last?.lines || []);
    }
    if (!selectedOffer || !original || selectedOffer.id === original.id) {
      return null;
    }
    return aggregateRateLevels(original.lines || []);
  }, [mode, selectedOffer, original, last]);

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-4rem)] min-h-0 flex-col bg-canvas">
        <div className="flex shrink-0 items-center gap-2.5 border-b border-border/60 bg-surface/90 px-4 py-3 sm:px-5">
          <div className="h-9 w-9 animate-pulse rounded-full bg-field/60" />
          <div className="flex flex-col gap-2">
            <div className="h-4 w-48 animate-pulse rounded-full bg-field/60" />
            <div className="h-3 w-32 animate-pulse rounded-full bg-field/60" />
          </div>
        </div>
        <div className="grid min-h-0 flex-1 lg:grid-cols-12">
          <div className="hidden min-h-0 flex-col gap-3 border-r border-border/60 p-4 sm:p-5 lg:col-span-7 lg:flex">
            <div className="h-16 w-2/3 animate-pulse rounded-[2rem] bg-field/60" />
            <div className="ml-auto h-16 w-1/2 animate-pulse rounded-[2rem] bg-field/60" />
            <div className="h-16 w-3/5 animate-pulse rounded-[2rem] bg-field/60" />
          </div>
          <div className="col-span-full flex min-h-0 flex-col gap-3 p-4 sm:p-5 lg:col-span-5">
            <div className="h-40 animate-pulse rounded-[2rem] bg-field/60" />
            <div className="h-40 animate-pulse rounded-[2rem] bg-field/60" />
            <div className="h-40 animate-pulse rounded-[2rem] bg-field/60" />
          </div>
        </div>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="flex h-[calc(100vh-4rem)] flex-col items-center justify-center gap-3">
        <p className="text-sm text-ink/60">Negotiation not found</p>
        <Button variant="secondary" onClick={() => router.push("/negotiations")}>
          Back
        </Button>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] min-h-0 flex-col bg-canvas">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-surface/90 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-start gap-2.5">
          <button
            type="button"
            onClick={() => router.push("/negotiations")}
            className="mt-0.5 rounded-full p-2 text-ink/60 hover:bg-hover hover:text-ink"
            aria-label="Back"
          >
            <HiArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-base font-semibold tracking-tight text-ink sm:text-lg">
                {detail.matterTitle || "Negotiation"}
              </h1>
              <NegotiationStatusBadge status={detail.status} />
              {negotiationPricingRequestUrl && <Link href={negotiationPricingRequestUrl} className="rounded-sm text-xs font-semibold text-brand underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">Request pricing help</Link>}
              {open && deadlinePassed && <Badge variant="error">Deadline passed</Badge>}
              {open && canUpdateNegotiation && (
                <button
                  type="button"
                  onClick={() => {
                    setExtendDate(todayIsoDate());
                    setActionErrors([]);
                    setExtendOpen((v) => !v);
                  }}
                  className="text-xs font-semibold text-ink/70 underline underline-offset-2 hover:text-ink"
                >
                  Extend deadline
                </button>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-ink/60">
              {detail.clientName}
              {detail.portalUserEmail ? ` · ${detail.portalUserEmail}` : ""}
              {!detail.ratesRouted && <><span className="mx-1.5 text-ink/20">·</span>
              <span className="tabular-nums font-semibold text-ink/65">
                {formatMoney(detail.latestGrossFees, currency)}
              </span></>}
              {!detail.ratesRouted && detail.latestMarginPct != null && (
                <span className="ml-1.5 tabular-nums text-ink/60">
                  {Number(detail.latestMarginPct).toFixed(1)}% margin
                </span>
              )}
            </p>
          </div>
        </div>

        <Tabs
          className="lg:hidden"
          tabs={[
            { id: "advisor", label: "Advisor" },
            { id: "rates", label: "Rates" },
          ]}
          activeId={mobilePane}
          onChange={setMobilePane}
        />
      </div>

      {open && extendOpen && canUpdateNegotiation && (
        <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border/60 bg-canvas px-4 py-3 sm:px-5">
          <label className="text-xs font-semibold text-ink/70">
            New response deadline
            <input
              type="date"
              value={extendDate}
              min={todayIsoDate()}
              onChange={(e) => setExtendDate(e.target.value)}
              className="ml-2 h-9 rounded-xl border border-border bg-field px-3 text-sm font-normal text-ink outline-none focus:ring-2 focus:ring-primary/15"
            />
          </label>
          <Button variant="cta" loading={acting} onClick={() => void submitExtension()}>
            Extend
          </Button>
          <Button variant="secondary" disabled={acting} onClick={() => {
              setActionErrors([]);
              setExtendOpen(false);
            }}>
            Cancel
          </Button>
          {actionErrors.length > 0 && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400">
              {actionErrors[0]}
            </p>
          )}
        </div>
      )}

      {agreed && (
        <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-3 bg-ink px-4 py-3 text-canvas shadow-[0_4px_14px_rgba(0,0,0,0.18)] sm:px-5">
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight">
              {pack?.status === "ACKNOWLEDGED"
                ? "Engagement agreed"
                : pack?.status === "SENT"
                  ? "Engagement pack sent: waiting for the client to acknowledge"
                  : pack
                    ? "Rates agreed: engagement pack drafted"
                    : "Rates agreed: issue engagement pack"}
            </p>
            <p className="mt-0.5 text-xs text-canvas/55">
              {pack
                ? pack.status === "ACKNOWLEDGED"
                  ? "Client has acknowledged the engagement letter."
                  : pack.status === "SENT"
                    ? "Rates are agreed. The Ratebook agreement is created automatically once the client acknowledges the pack."
                    : "Draft ready to review and send."
                : "Generate a letter and annexed fee schedule from the locked rates."}
            </p>
          </div>
          <Button
            variant="cta"
            className="!bg-canvas !text-ink hover:!bg-canvas/90"
            onClick={() => router.push(`/negotiations/${uid}/engagement-pack`)}
          >
            {pack ? "Open engagement pack" : "Generate engagement pack"}
          </Button>
        </div>
      )}

      {agreed && pack?.status === "ACKNOWLEDGED" && (
        <div className="shrink-0 border-b border-border/60 bg-canvas px-4 py-3 sm:px-5">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">Ratebook agreement</p>
          <AgreementStatusList
            negotiationUid={uid}
            onAgreements={onAgreements}
            emptyText="Agreement is being created. The client has acknowledged the engagement pack."
          />
        </div>
      )}

      <div className="grid min-h-0 flex-1 lg:grid-cols-12">
        <section
          className={`min-h-0 min-w-0 flex-col border-r border-border/60 bg-canvas lg:col-span-7 ${
            mobilePane === "advisor" ? "flex" : "hidden lg:flex"
          }`}
        >
          <FirmAdvisorWorkspace
            negotiationUid={uid}
            currency={currency}
            matterTitle={detail.matterTitle}
            clientProfileUid={detail.clientProfileUid}
            open={open}
            onApplyRates={(lines) => {
              if (!last || !lines.length) return;
              const baseline = latestCommercialOffer(detail.rounds) || last;
              setSelectedRoundId(baseline?.id ?? null);
              setDrafts(
                aggregateRateLevels(
                  (baseline?.lines || last.lines).map((line) => {
                    const match = lines.find(
                      (x) =>
                        (x.feeEarnerLevelUid &&
                          x.feeEarnerLevelUid === line.feeEarnerLevelUid) ||
                        (x.feeEarnerLevelCode &&
                          x.feeEarnerLevelCode === line.feeEarnerLevelCode) ||
                        (x.feeEarnerLevelName &&
                          x.feeEarnerLevelName === line.feeEarnerLevelName)
                    );
                    return match
                      ? { ...line, hourlyRate: Number(match.hourlyRate) }
                      : line;
                  })
                )
              );
              setMode("counter");
              setRail("rates");
              setMobilePane("rates");
              toast.success("Rates applied to editor");
            }}
            onSubmitRates={async (lines) => {
              if (!last) return;
              setActionErrors([]);
              setActing(true);
              try {
                const baseline = latestCommercialOffer(detail.rounds) || last;
                const baseLines = baseline?.lines || last.lines;
                const edited = aggregateRateLevels(
                  baseLines.map((line) => {
                    const match = lines.find(
                      (x) =>
                        (x.feeEarnerLevelUid &&
                          x.feeEarnerLevelUid === line.feeEarnerLevelUid) ||
                        (x.feeEarnerLevelCode &&
                          x.feeEarnerLevelCode === line.feeEarnerLevelCode) ||
                        (x.feeEarnerLevelName &&
                          x.feeEarnerLevelName === line.feeEarnerLevelName)
                    );
                    return match
                      ? { ...line, hourlyRate: Number(match.hourlyRate) }
                      : line;
                  })
                );
                const counterLines = linesFromRateDrafts(baseLines, edited);
                const problems = validateCounter({ lines: counterLines, comment, party: "FIRM" });
                if (problems.length) {
                  setActionErrors(problems);
                  throw new Error(problems[0]);
                }
                await negotiationApi.firmCounter(uid, {
                  comment: comment || undefined,
                  lines: counterLines,
                });
                toast.success("Counter sent to client");
                setComment("");
                await load({ silent: true });
              } catch (err: unknown) {
                if (err instanceof Error && !("response" in err)) {
                  toast.error(err.message);
                } else {
                  fail(err, "Counter failed - rates may breach margin floor.");
                }
                throw err;
              } finally {
                setActing(false);
              }
            }}
            onNegotiationUpdated={({ toolName } = {}) => {
              void load({ silent: true });
              if (toolName === "accept_client_counter") {
                toast.success("Client counter accepted");
              } else if (toolName === "submit_firm_counter") {
                toast.success("Counter sent to client");
              } else {
                toast.success("Negotiation updated");
              }
            }}
          />
        </section>

        <section
          className={`min-h-0 min-w-0 flex-col bg-surface lg:col-span-5 ${
            mobilePane === "rates" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div className="shrink-0 border-b border-border/60 px-4 py-2">
            <Tabs
              tabs={[
                { id: "rates", label: "Rate card", icon: HiOutlineDocumentText },
                { id: "history", label: "History", icon: HiOutlineChatAlt2 },
              ]}
              activeId={rail}
              onChange={setRail}
            />
          </div>

          <div className="rates-scrollable min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
            {rail === "rates" ? (
              <div className="space-y-6 animate-fade-in">
                {!detail.ratesRouted && detail.scopeSummary && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60">
                      Scope
                    </p>
                    <ul className="mt-3 space-y-3">
                      {detail.scopeSummary
                        .split(/\n+/)
                        .map((line) => line.replace(/^[-•*]\s*/, "").trim())
                        .filter(Boolean)
                        .map((line) => {
                          const parts = line.split(/\s+[—–-]\s+/);
                          const title = parts[0];
                          const body = parts.slice(1).join(" — ");
                          return (
                            <li key={line} className="flex gap-3">
                              <span
                                aria-hidden
                                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink/35"
                              />
                              <div className="min-w-0">
                                <p className="text-sm font-semibold tracking-tight text-ink">
                                  {title}
                                </p>
                                {body && (
                                  <p className="mt-0.5 text-[13px] leading-relaxed text-ink/60">
                                    {body}
                                  </p>
                                )}
                              </div>
                            </li>
                          );
                        })}
                    </ul>
                  </div>
                )}

                {detail.ratesRouted ? (
                  <div role="status" className="rounded-[1.25rem] border border-border bg-surface p-5">
                    <p className="text-sm font-semibold text-ink">Rates and financial terms are handled by Pricing.</p>
                    {negotiationPricingRequestUrl && <Link href={negotiationPricingRequestUrl} className="mt-2 inline-flex rounded-sm text-sm font-semibold text-brand underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">Open a prefilled pricing request</Link>}
                  </div>
                ) : <div>
                  <OfferCompareRail
                    rounds={detail.rounds || []}
                    currency={currency}
                    viewer="FIRM"
                    selectedRoundId={selectedOffer?.id ?? null}
                    onSelect={selectOffer}
                    showMargin
                    partyLabels={{ FIRM: "Firm", CLIENT: "Client" }}
                  />

                  <div className="mt-6 mb-4 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60">
                        {mode === "counter" ? "Revised rates" : "Fee earner detail"}
                      </p>
                      {mode === "counter" && (
                        <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-ink">
                          {formatMoney(
                            drafts.reduce((s, d) => s + d.hours * d.hourlyRate, 0),
                            currency
                          )}
                        </p>
                      )}
                    </div>
                    {open && mode === "view" && (
                      <Button
                        variant="secondary"
                        onClick={() => {
                          const baseline =
                            latestCommercialOffer(detail.rounds) || last;
                          setSelectedRoundId(baseline?.id ?? null);
                          setDrafts(aggregateRateLevels(baseline?.lines || []));
                          setMode("counter");
                        }}
                      >
                        Counter
                      </Button>
                    )}
                    {open && mode === "counter" && (
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setMode("view");
                          const offer =
                            offers.find((o) => o.id === selectedRoundId) ||
                            latestCommercialOffer(detail.rounds) ||
                            last;
                          setDrafts(aggregateRateLevels(offer?.lines || []));
                        }}
                      >
                        Reset
                      </Button>
                    )}
                  </div>
                  <RateCardEditor
                    currency={currency}
                    drafts={drafts}
                    editable={mode === "counter" && open}
                    onChange={setDrafts}
                    compareAgainst={compareAgainst}
                    compareLabel={
                      mode === "counter"
                        ? "Current"
                        : selectedOffer?.id === original?.id
                          ? "Opening"
                          : "Original"
                    }
                  />

                  <div className="mt-6">
                    <RateIntelligencePanel
                      ownAgreementShown={ownAgreementShown}
                      intelligence={rateIntelligence}
                      isLoading={rateIntelligenceLoading}
                      drafts={drafts}
                      currency={currency}
                    />
                  </div>
                </div>}
              </div>
            ) : (
              <div className="space-y-8 animate-fade-in">
                <NegotiationRoundTimeline
                  rounds={detail.rounds || []}
                  currency={currency}
                  partyLabels={{ FIRM: "Firm", CLIENT: "Client" }}
                  showMargin
                  showFinancials={!detail.ratesRouted}
                  showComments={!detail.ratesRouted}
                />
                <AuditTrailPanel
                  entityUid={uid}
                  title="Audit trail"
                  maxRows={15}
                />
              </div>
            )}
          </div>

          {open && (
            <div className="shrink-0 space-y-3 border-t border-border/60 bg-surface p-4">
              <Textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={2}
                maxLength={MAX_COMMENT_LENGTH}
                placeholder="Note to client (required if you reject)"
              />
              <p className="text-right text-[11px] tabular-nums text-ink/50">
                {comment.length.toLocaleString("en-US")} / {MAX_COMMENT_LENGTH.toLocaleString("en-US")}
              </p>
              {(actionErrors.length > 0 || counterProblems.length > 0 || counterHasNoLines) &&
                !extendOpen && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700 dark:border-red-800 dark:bg-red-950/30 dark:text-red-300"
                  >
                    {counterHasNoLines && (
                      <p>
                        This negotiation has no rate lines, so a counter cannot be sent. Open the
                        pricing scenario to add rates first.
                      </p>
                    )}
                    {(() => {
                      const all = [...new Set([...counterProblems, ...actionErrors])];
                      return all.length === 1 ? (
                        <p>{all[0]}</p>
                      ) : all.length > 1 ? (
                        <ul className="list-disc pl-4">
                          {all.map((m) => (
                            <li key={m}>{m}</li>
                          ))}
                        </ul>
                      ) : null;
                    })()}
                  </div>
                )}
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  variant="secondary"
                  loading={acting}
                  onClick={async () => {
                    setActionErrors([]);
                    setActing(true);
                    try {
                      await negotiationApi.firmWithdraw(uid, { comment });
                      toast.success("Proposal withdrawn");
                      await load();
                    } catch (err: unknown) {
                      fail(err, "Withdraw failed.");
                    } finally {
                      setActing(false);
                    }
                  }}
                >
                  Withdraw
                </Button>
                <Button
                  variant="secondary"
                  loading={acting}
                  onClick={async () => {
                    const reasonProblem = validateRejectReason(comment);
                    if (reasonProblem) {
                      setActionErrors([`To reject, add a note. ${reasonProblem}`]);
                      return;
                    }
                    setActionErrors([]);
                    setActing(true);
                    try {
                      await negotiationApi.firmReject(uid, { comment: comment.trim() });
                      toast.success("Rejected");
                      await load();
                    } catch (err: unknown) {
                      fail(err, "Reject failed.");
                    } finally {
                      setActing(false);
                    }
                  }}
                >
                  Reject
                </Button>
                {canAcceptClient && (
                  <Button
                    variant="cta"
                    loading={acting}
                    onClick={async () => {
                      setActionErrors([]);
                      setActing(true);
                      try {
                        await negotiationApi.firmAcceptCounter(uid, { comment });
                        toast.success("Client counter accepted");
                        await load();
                      } catch (err: unknown) {
                        fail(err, "Cannot accept - check margin floor.");
                      } finally {
                        setActing(false);
                      }
                    }}
                  >
                    Accept client counter
                  </Button>
                )}
                {mode === "counter" && (
                  <Button
                    variant="cta"
                    loading={acting}
                    disabled={counterHasNoLines || counterProblems.length > 0}
                    onClick={async () => {
                      if (!last) return;
                      setActionErrors([]);
                      setActing(true);
                      try {
                        await negotiationApi.firmCounter(uid, {
                          comment,
                          lines: linesFromRateDrafts(last.lines, drafts),
                        });
                        toast.success("Counter sent to client");
                        await load();
                      } catch (err: unknown) {
                        fail(err, "Counter failed - rates may breach margin floor.");
                      } finally {
                        setActing(false);
                      }
                    }}
                  >
                    Send counter
                  </Button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
