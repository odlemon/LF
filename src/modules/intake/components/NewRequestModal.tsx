"use client";

import React, { useState, useEffect } from "react";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { PermissionGate } from "@/components/shared/PermissionGate";
import { PERMISSIONS } from "@/lib/utils/permissions";
import { ClientSearchSelect } from "./ClientSearchSelect";
import { getClientGuidelineTerms, type FrontDoorClientTerm } from "@/lib/api/modules/front-door.api";
import { ParentGuidelineNotice, useParentGuidelineNotice } from "./IntakeGuidelineTerms";
import { ClientTermsPanel } from "@/modules/pricing/components/PricingFrontDoor";
import { ClientAiPolicyBanner } from "@/modules/ai-config/components/ClientAiPolicyBanner";
import { listClients, getPracticeAreas, getRateCards } from "@/lib/api/modules/firm.api";
import { PracticeArea } from "@/modules/firm/types";
import { CreatePricingRequestCommand } from "../types";
import { ClientProfile } from "@/modules/firm/types";

interface NewRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (command: CreatePricingRequestCommand) => Promise<void>;
}

export function NewRequestModal({ isOpen, onClose, onCreate }: NewRequestModalProps) {
  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [practiceAreas, setPracticeAreas] = useState<PracticeArea[]>([]);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [clientProfileUid, setClientProfileUid] = useState("");
  const [title, setTitle] = useState("");
  const [matterReference, setMatterReference] = useState("");
  const [practiceAreaUid, setPracticeAreaUid] = useState("");
  const [officeCode, setOfficeCode] = useState("");
  const [offices, setOffices] = useState<string[]>([]);
  const [clientError, setClientError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset the form each time the modal opens (adjusting state during render).
  const [wasOpen, setWasOpen] = useState(false);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setClientProfileUid("");
      setTitle("");
      setMatterReference("");
      setPracticeAreaUid("");
      setOfficeCode("");
      setClientError(null);
      setTitleError(null);
      setSubmitError(null);
      setClientsLoading(true);
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    Promise.all([
      listClients({ size: 100, sort: "name,asc" }),
      getPracticeAreas(),
      getRateCards(),
    ])
      .then(([clientList, areas, rateCards]) => {
        setClients(clientList);
        setPracticeAreas(areas.filter((a) => a.active));
        setOffices(
          Array.from(new Set(rateCards.map((c) => c.officeCode).filter((o): o is string => !!o))).sort()
        );
      })
      .catch(() => setSubmitError("Failed to load form data. Please try again."))
      .finally(() => setClientsLoading(false));
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let valid = true;
    if (!clientProfileUid) {
      setClientError("Please select a client");
      valid = false;
    } else {
      setClientError(null);
    }
    if (!title.trim()) {
      setTitleError("Title is required");
      valid = false;
    } else {
      setTitleError(null);
    }
    if (!valid) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const command: CreatePricingRequestCommand = {
        clientProfileUid,
        title: title.trim(),
        ...(matterReference.trim() ? { matterReference: matterReference.trim() } : {}),
        ...(practiceAreaUid ? { practiceAreaUid } : {}),
        ...(officeCode ? { officeCode } : {}),
      };
      await onCreate(command);
      onClose();
    } catch (err: unknown) {
      const e = err as { message?: string; response?: { data?: { message?: string } } };
      setSubmitError(e.response?.data?.message || e.message || "Failed to create request");
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitDisabled =
    isSubmitting || clientsLoading || clients.length === 0;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="New Pricing Request" size={clientProfileUid ? "3xl" : "md"}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {submitError && <Alert variant="error" message={submitError} />}

        <PermissionGate
          permission={PERMISSIONS.CLIENT_READ}
          fallback={
            <Alert
              variant="warning"
              message="You do not have permission to view clients. Contact your administrator."
            />
          }
        >
          {clientsLoading ? (
            <div className="flex flex-col gap-2 animate-pulse">
              <div className="h-4 w-24 bg-field rounded" />
              <div className="h-10 bg-field rounded-full" />
            </div>
          ) : clients.length === 0 ? (
            <div className="p-4 bg-field border border-border rounded-xl text-center">
              <p className="text-sm font-semibold text-ink/65">No clients available</p>
              <p className="text-xs text-ink/60 mt-1">
                Contact your administrator or use seed data in development.
              </p>
            </div>
          ) : (
            <ClientSearchSelect
              clients={clients}
              value={clientProfileUid}
              onChange={setClientProfileUid}
              isLoading={clientsLoading}
              error={clientError ?? undefined}
              disabled={isSubmitting}
            />
          )}
        </PermissionGate>

        {clientProfileUid && (
          <ClientAiPolicyBanner
            clientProfileUid={clientProfileUid}
            manualPath="You can still create the request; the scope is built by hand and the chat stays off."
          />
        )}

        {clientProfileUid && <ClientGuidelineTerms key={clientProfileUid} clientProfileUid={clientProfileUid} />}

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-ink/80 uppercase tracking-wider">
            Title <span className="text-red-600 dark:text-red-400">*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Acquisition of XYZ Limited"
            disabled={isSubmitting || clientsLoading}
            className={`px-5 py-2.5 bg-field border rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-primary transition-all text-ink font-semibold ${
              titleError ? "border-red-300" : "border-border"
            }`}
          />
          {titleError && (
            <span className="text-[10px] font-bold text-red-500 pl-1">{titleError}</span>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="pricing-request-matter-reference" className="text-xs font-semibold uppercase tracking-wider text-ink/80">
            Matter reference <span className="font-normal normal-case tracking-normal text-ink/50">(optional)</span>
          </label>
          <Input
            id="pricing-request-matter-reference"
            value={matterReference}
            onChange={(e) => setMatterReference(e.target.value)}
            maxLength={255}
            placeholder="Client or firm matter ID"
            disabled={isSubmitting || clientsLoading}
          />
          <p className="px-1 text-[11px] leading-relaxed text-ink/55">
              Your reference carries through pricing, negotiation, Ratebook and bill checks. If you leave it blank, Lysp assigns a stable internal reference.
          </p>
        </div>

        <Select
          label="Practice Area"
          value={practiceAreaUid}
          onChange={setPracticeAreaUid}
          placeholder="Select practice area (optional)"
          disabled={isSubmitting || clientsLoading}
          options={[
            { value: "", label: "Select practice area" },
            ...practiceAreas.map((a) => ({ value: a.uid, label: a.name })),
          ]}
        />

        {offices.length > 0 && (
          <div>
            <Select
              label="Office"
              value={officeCode}
              onChange={setOfficeCode}
              placeholder="Firm default"
              disabled={isSubmitting || clientsLoading}
              options={[
                { value: "", label: "Firm default" },
                ...offices.map((o) => ({ value: o, label: o })),
              ]}
            />
            <p className="mt-1.5 px-1 text-[11px] leading-relaxed text-ink/55">
              The office selects the rate card and quote currency. The sending step will ask you to confirm that currency with the client.
            </p>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={isSubmitting} disabled={submitDisabled}>
            Create
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** The client's guideline terms, shown as soon as the client is chosen so pricing starts from what it must respect. */
function ClientGuidelineTerms({ clientProfileUid }: { clientProfileUid: string }) {
  const [terms, setTerms] = useState<FrontDoorClientTerm[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const parentNotice = useParentGuidelineNotice(clientProfileUid, null, terms !== null && terms.length === 0);

  useEffect(() => {
    const controller = new AbortController();
    getClientGuidelineTerms(clientProfileUid, controller.signal)
      .then(setTerms)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [clientProfileUid, attempt]);

  if (failed) {
    return (
      <div role="alert" className="rounded-xl border border-border bg-field px-4 py-3 text-xs leading-5 text-ink/75">
        The client&apos;s guideline terms could not be loaded, so they are not shown here. This does not mean the client has none.{" "}
        <button type="button" onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }} className="font-semibold text-ink underline underline-offset-2">
          Try again
        </button>
      </div>
    );
  }
  if (terms === null) return <div className="h-16 animate-pulse rounded-xl bg-field" aria-busy="true" aria-label="Loading the client's guideline terms" />;
  if (terms.length === 0) {
    return (
      <div className="space-y-2 rounded-xl border border-border bg-field px-4 py-3 text-xs leading-5 text-ink/75">
        <p>
          No published guideline is in force for this client today, so pricing is not checked against guideline terms. A guideline that takes effect later applies once the matter&apos;s start date falls within it.
        </p>
        {parentNotice && <ParentGuidelineNotice notice={parentNotice} />}
      </div>
    );
  }
  return <div className="max-h-[50vh] overflow-y-auto"><ClientTermsPanel terms={terms} /></div>;
}
