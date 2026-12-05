"use client";

import { Skeleton, SkeletonCard, SkeletonTable, LoadError } from "@/components/ui/Skeleton";
import type { ApiError } from "@/lib/apiError";
import type { ClientProfile } from "@/modules/firm/types";

import React, { useState, use } from "react";
import { useClientDetail } from "@/modules/firm/hooks/useFirm";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import Link from "next/link";
import toast from "react-hot-toast";
import { HiArrowLeft, HiMail, HiUser, HiPlus, HiPencil, HiLink } from "react-icons/hi";
import { AuditTrailPanel } from "@/components/shared/AuditTrailPanel";
import { ClientIntelligencePanel } from "@/modules/analytics/components/ClientIntelligencePanel";
import { MeasuredOutcomesSection } from "@/modules/analytics/components/MeasuredOutcomesSection";
import { useAnalyticsScope } from "@/modules/analytics/useAnalyticsScope";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/lib/utils/permissions";
import { NegotiatedRatesCard } from "@/modules/commercial-billing/variance/NegotiatedRatesCard";
import { ClientTierBadge } from "@/modules/firm/components/ClientTierBadge";
import { ClientAiPolicyBanner } from "@/modules/ai-config/components/ClientAiPolicyBanner";
import { AgreementStatusList } from "@/modules/commercial-billing/AgreementStatusList";
import { ClientFormModal } from "@/modules/firm/components/ClientFormModal";
import { ClientRateAccessCard } from "@/modules/commercial-billing/ClientRateAccessCard";
import { SelectedClient } from "@/modules/commercial-billing/ClientCoveragePanel";
import { today } from "@/modules/commercial-billing/ClientCoverageForms";

interface ClientDetailPageProps {
  params: Promise<{ uid: string }>;
}

export default function ClientDetailPage({ params }: ClientDetailPageProps) {
  const { uid } = use(params);
  const { client, portalUsers, isLoading, error, updateClient, invitePortalUser, refetch } = useClientDetail(uid);
  const analyticsScope = useAnalyticsScope();
  const financeView = usePermission(PERMISSIONS.ANALYTICS_FINANCE_VIEW);
  const canSeeMeasured = analyticsScope.firmWide || financeView;
  const canWriteBilling = usePermission(PERMISSIONS.RATEBOOK_WRITE);
  // The rate access, routing and coverage endpoints require RATEBOOK_READ; without it they only return 403.
  const canReadRatebook = usePermission(PERMISSIONS.RATEBOOK_READ);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [isInvitingUser, setIsInvitingUser] = useState(false);

  if (isLoading && !client) {
    return (
      <div role="status" aria-busy="true" className="p-8 max-w-4xl w-full mx-auto flex flex-col gap-6">
        <span className="sr-only">Loading client</span>
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-72" />
        <SkeletonCard lines={5} className="h-48" />
        <SkeletonTable label="Loading portal users" rows={3} />
      </div>
    );
  }

  if (error || !client) {
    return <LoadError title="Client unavailable" message={error || "Client profile not found."} onRetry={() => void refetch()} />;
  }

  const handleSaveProfile = async (data: Partial<ClientProfile>) => {
    await updateClient(data);
    toast.success("Client profile updated.");
    setIsEditModalOpen(false);
  };

  const handleInviteUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim() || !inviteEmail.trim()) {
      toast.error("Please enter a name and email.");
      return;
    }
    setIsInvitingUser(true);
    try {
      await invitePortalUser({ name: inviteName, email: inviteEmail });
      toast.success(`Portal invitation dispatched to ${inviteEmail}.`);
      setIsInviteModalOpen(false);
      setInviteName("");
      setInviteEmail("");
    } catch (err) {
      toast.error((err as ApiError).message || "Failed to invite portal user.");
    } finally {
      setIsInvitingUser(false);
    }
  };

  return (
    <div className="p-8 max-w-5xl w-full mx-auto flex flex-col gap-6">
      <div>
        <Link
          href="/clients"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink/60 hover:text-ink transition-colors mb-4 py-1.5 -mt-1.5 rounded"
        >
          <HiArrowLeft className="w-3.5 h-3.5" />
          Back to Clients
        </Link>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-ink tracking-tight">{client.name}</h1>
            <div className="flex items-center gap-2.5 mt-2">
              <ClientTierBadge tier={client.tier} />
              <span className="text-xs text-ink/60 font-medium capitalize">
                {client.type.toLowerCase().replace("_", " ")}
              </span>
            </div>
            <ClientAiPolicyBanner
              clientProfileUid={client.uid}
              manualPath="Pricing for this client is scoped by hand; no model sees the brief."
              className="mt-3 max-w-xl"
            />
          </div>
          <Button variant="secondary" onClick={() => setIsEditModalOpen(true)}>
            <HiPencil className="w-4 h-4" />
            Edit Profile
          </Button>
        </div>
      </div>

      <div className="bg-surface rounded-[2rem] border border-border/60 shadow-sm p-6">
        <h2 className="text-sm font-bold text-ink mb-4 pb-2 border-b border-border">Ratebook agreements</h2>
        <AgreementStatusList
          clientProfileUid={client.uid}
          emptyText="This client has no Ratebook agreement yet. One is created when the client acknowledges an engagement pack."
        />
      </div>

      {canReadRatebook && <ClientRateAccessCard clientProfileUid={uid} />}

      {canReadRatebook && (
        <SelectedClient
          key={uid}
          clientProfileUid={uid}
          asOf={today()}
          canWrite={canWriteBilling}
          onChanged={(message) => { if (message) toast.success(message); }}
          linkToRecord={false}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="bg-surface rounded-[2rem] border border-border/60 shadow-sm p-6 lg:col-span-2">
          <h2 className="text-sm font-bold text-ink mb-4 pb-2 border-b border-border">
            Client Details
          </h2>

          <div className="grid grid-cols-2 gap-x-6 gap-y-5 text-sm text-ink">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold text-ink/60 uppercase tracking-wider">Type</span>
              <span className="font-semibold text-ink capitalize">{client.type.toLowerCase().replace("_", " ")}</span>
            </div>

            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold text-ink/60 uppercase tracking-wider">Tier</span>
              <ClientTierBadge tier={client.tier} />
            </div>

            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold text-ink/60 uppercase tracking-wider">Primary Contact</span>
              <span className="font-semibold text-ink">{client.contactName}</span>
            </div>

            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold text-ink/60 uppercase tracking-wider">Country</span>
              <span className="font-semibold text-ink">{client.country}</span>
            </div>

            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold text-ink/60 uppercase tracking-wider">Sector</span>
              <span className="font-semibold text-ink">{client.sector || "Not recorded"}</span>
            </div>

            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold text-ink/60 uppercase tracking-wider">Jurisdiction</span>
              <span className="font-semibold text-ink">{client.jurisdiction || "Not recorded"}</span>
            </div>

            <div className="flex flex-col gap-0.5 col-span-2">
              <span className="text-xs font-bold text-ink/60 uppercase tracking-wider">Contact Email</span>
              <span className="font-medium text-ink/80 flex items-center gap-1.5">
                <HiMail className="w-4 h-4 text-ink/60" />
                {client.contactEmail}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-surface rounded-[2rem] border border-border/60 shadow-sm p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3 pb-2 border-b border-border">
            <h2 className="text-sm font-bold text-ink">Portal Logins</h2>
            <button
              onClick={() => setIsInviteModalOpen(true)}
              className="text-xs font-bold text-primary hover:underline py-1.5 -my-1.5 flex items-center gap-1 transition-colors"
            >
              <HiPlus className="w-3.5 h-3.5" />
              Invite
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {portalUsers.length === 0 ? (
              <div className="text-center py-6 bg-field border border-dashed border-border rounded-xl text-xs text-ink/60">
                No portal users configured. Click &apos;Invite&apos; to authorize client representatives.
              </div>
            ) : (
              portalUsers.map((user) => (
                <div
                  key={user.uid}
                  className="p-3.5 border border-border hover:border-border rounded-xl flex items-center justify-between gap-4 transition-all"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-field flex items-center justify-center text-ink/60 shrink-0">
                      <HiUser className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex flex-col">
                      <span className="text-xs font-bold text-ink truncate leading-tight">{user.name}</span>
                      <span className="text-[10px] text-ink/60 truncate mt-0.5">{user.email}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {user.active ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold bg-hover text-ink/80 border border-border uppercase tracking-wide">
                        Active
                      </span>
                    ) : (
                      <>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-100 uppercase tracking-wide">
                          Pending
                        </span>
                        {user.inviteToken && (
                          <button
                            type="button"
                            onClick={() => {
                              const portalBase =
                                process.env.NEXT_PUBLIC_PORTAL_URL || window.location.origin;
                              const link = `${portalBase}/portal/login?token=${user.inviteToken}`;
                              navigator.clipboard.writeText(link);
                              toast.success("Invite link copied — share it with the client contact.");
                            }}
                            title="Copy invite link (no email is sent automatically yet — share this link directly)"
                            className="p-1.5 hover:bg-field rounded-lg text-ink/60 hover:text-primary transition-colors"
                          >
                            <HiLink className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Relationship intelligence, above activity history: the partner's question is
          "is this healthy", not "what changed on the record". */}
      <div className="mt-2">
        <ClientIntelligencePanel clientProfileUid={uid} />
      </div>

      {/* Stage 6: negotiated rates vs what is actually billed (read-only; hidden without RATEBOOK_READ). */}
      <div className="mt-2 flex flex-col gap-4">
        <NegotiatedRatesCard clientProfileUid={uid} />
        {canSeeMeasured && <MeasuredOutcomesSection clientProfileUid={uid} compact />}
      </div>

      {/* Activity History timeline compliance panel */}
      <div className="bg-surface rounded-[2rem] border border-border/60 shadow-sm p-6 mt-2">
        <AuditTrailPanel entityUid={uid} title="Client Account Activity History" />
      </div>

      <Modal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        title="Invite Client Contact"
        size="md"
      >
            <p className="text-xs text-ink/60 mb-4">
              Authorize {client.name} contacts to view pricing requests, scoping, and negotiate bids directly.
            </p>

            <form onSubmit={handleInviteUser} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-ink/60 uppercase tracking-wider">
                  Contact Name
                </label>
                <input aria-label="Contact Name"
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="e.g. John Doe"
                  className="px-5 py-2.5 bg-field border border-border rounded-full text-xs focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition-all text-ink"
                  required
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-ink/60 uppercase tracking-wider">
                  Contact Email
                </label>
                <input aria-label="Contact Email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="e.g. john@astrazeneca.com"
                  className="px-5 py-2.5 bg-field border border-border rounded-full text-xs focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition-all text-ink"
                  required
                />
              </div>

              <div className="flex justify-end gap-2.5 mt-4 pt-3.5 border-t border-border">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setIsInviteModalOpen(false)}
                  disabled={isInvitingUser}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" loading={isInvitingUser}>
                  Send Invitation
                </Button>
              </div>
            </form>
      </Modal>

      <ClientFormModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSave={handleSaveProfile}
        client={client}
        onOpenRecords={() => {
          setIsEditModalOpen(false);
          requestAnimationFrame(() => document.getElementById("client-records")?.scrollIntoView({ behavior: "smooth", block: "start" }));
        }}
      />
    </div>
  );
}
