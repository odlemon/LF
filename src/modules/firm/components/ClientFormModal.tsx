"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ClientProfile, CreateClientProfileCommand } from "../types";
import { HiX } from "react-icons/hi";
import { Select } from "@/components/ui/Select";
import { FormError } from "@/components/ui/FormError";
import { ApiError } from "@/lib/apiError";
import { useDialog } from "@/components/ui/useDialog";

interface ClientFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: CreateClientProfileCommand) => Promise<unknown>;
  client?: ClientProfile | null;
  /** On the client record page: closes this form and brings the dated records into view. */
  onOpenRecords?: () => void;
}

// Older seed data stores the country as a spelled-out name rather than the ISO code this
// Select's options use; without this, editing one of those clients shows "Choose option..."
// and re-saving silently blanks a country that was already set.
const COUNTRY_NAME_TO_ISO: Record<string, string> = {
  "united kingdom": "GB",
  "united states": "US",
  "united states of america": "US",
  "germany": "DE",
  "france": "FR",
  "south africa": "ZA",
  "australia": "AU",
};

function toIsoCountry(value: string): string {
  return COUNTRY_NAME_TO_ISO[value.trim().toLowerCase()] ?? value;
}

export function ClientFormModal({
  isOpen,
  onClose,
  onSave,
  client,
  onOpenRecords,
}: ClientFormModalProps) {
  const [name, setName] = useState("");
  const [type, setType] = useState<"CORPORATE" | "INDIVIDUAL" | "GOVERNMENT" | "FINANCIAL_INSTITUTION">("CORPORATE");
  const [tier, setTier] = useState<"STANDARD" | "PREFERRED" | "STRATEGIC">("STANDARD");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [country, setCountry] = useState("US");
  const [sector, setSector] = useState("");
  const [jurisdiction, setJurisdiction] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [syncedFor, setSyncedFor] = useState<{ client: ClientProfile | null | undefined; isOpen: boolean } | null>(null);
  if (!syncedFor || syncedFor.client !== client || syncedFor.isOpen !== isOpen) {
    setSyncedFor({ client, isOpen });
    if (client) {
      setName(client.name);
      setType(client.type);
      setTier(client.tier);
      setContactName(client.contactName);
      setContactEmail(client.contactEmail);
      setCountry(toIsoCountry(client.country));
      setSector(client.sector ?? "");
      setJurisdiction(client.jurisdiction ?? "");
    } else {
      setName("");
      setType("CORPORATE");
      setTier("STANDARD");
      setContactName("");
      setContactEmail("");
      setCountry("US");
      setSector("");
      setJurisdiction("");
    }
    setModalError(null);
  }

  const { titleId, dialogProps } = useDialog(isOpen, onClose);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contactName.trim() || !contactEmail.trim() || !country.trim()) {
      setModalError("Name, contact name, email, and country are required.");
      return;
    }
    const missing = [!sector.trim() && "sector", !jurisdiction.trim() && "jurisdiction"].filter(Boolean);
    if (missing.length > 0) {
      setModalError(`Client ${missing.join(" and ")} ${missing.length === 1 ? "is" : "are"} required.`);
      return;
    }
    setIsSubmitting(true);
    setModalError(null);
    try {
      await onSave({
        name,
        type,
        tier,
        contactName,
        contactEmail,
        country,
        sector: sector.trim(),
        jurisdiction: jurisdiction.trim(),
      });
      onClose();
    } catch (err) {
      setModalError((err as ApiError).message || "Failed to save client profile.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
      <div {...dialogProps} className="focus:outline-none bg-surface rounded-xl max-w-md w-full shadow-2xl p-6 relative animate-fade-in-up z-50 border border-border">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 text-ink/60 hover:text-ink/65 p-1 rounded-lg hover:bg-field transition-colors"
        >
          <HiX className="w-5 h-5" />
        </button>

        <h3 id={titleId} className="text-lg font-bold text-ink mb-4 pr-8">
          {client ? "Edit Client Profile" : "Add Client"}
        </h3>

        {modalError && (
          <FormError message={modalError} />
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-ink/80 uppercase tracking-wider">
              Client Name
            </label>
            <input aria-label="Client Name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. AstraZeneca Plc"
              className="px-5 py-2.5 bg-field border border-border rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition-all text-ink"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-ink/80 uppercase tracking-wider">
                Type
              </label>
              <Select
                value={type}
                onChange={(val) => setType(val as CreateClientProfileCommand["type"])}
                options={[
                  { value: "CORPORATE", label: "Corporate" },
                  { value: "INDIVIDUAL", label: "Individual" },
                  { value: "GOVERNMENT", label: "Government" },
                  { value: "FINANCIAL_INSTITUTION", label: "Financial Institution" },
                ]}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-ink/80 uppercase tracking-wider">
                Tier
              </label>
              <Select
                value={tier}
                onChange={(val) => setTier(val as CreateClientProfileCommand["tier"])}
                options={[
                  { value: "STANDARD", label: "Standard" },
                  { value: "PREFERRED", label: "Preferred" },
                  { value: "STRATEGIC", label: "Strategic" },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-ink/80 uppercase tracking-wider">
                Contact Name
              </label>
              <input aria-label="Contact Name"
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Sarah Jenkins"
                className="px-5 py-2.5 bg-field border border-border rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition-all text-ink"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-ink/80 uppercase tracking-wider">
                Country (ISO)
              </label>
              <Select
                value={country}
                onChange={setCountry}
                options={[
                  { value: "GB", label: "United Kingdom (GB)" },
                  { value: "US", label: "United States (US)" },
                  { value: "DE", label: "Germany (DE)" },
                  { value: "FR", label: "France (FR)" },
                  { value: "ZA", label: "South Africa (ZA)" },
                  { value: "AU", label: "Australia (AU)" },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="client-sector" className="text-xs font-semibold text-ink/80 uppercase tracking-wider">
                Sector
              </label>
              <input id="client-sector"
                type="text"
                value={sector}
                maxLength={100}
                onChange={(e) => setSector(e.target.value)}
                placeholder="Financial services"
                className="h-9 px-5 bg-field border border-border rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition-all text-ink"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="client-jurisdiction" className="text-xs font-semibold text-ink/80 uppercase tracking-wider">
                Jurisdiction
              </label>
              <input id="client-jurisdiction"
                type="text"
                value={jurisdiction}
                maxLength={100}
                onChange={(e) => setJurisdiction(e.target.value)}
                placeholder="New York"
                className="h-9 px-5 bg-field border border-border rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition-all text-ink"
                required
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-ink/80 uppercase tracking-wider">
              Contact Email
            </label>
            <input aria-label="Contact Email"
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="e.g. contact@client.com"
              className="px-5 py-2.5 bg-field border border-border rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition-all text-ink"
              required
            />
          </div>

          {!client && (
            <p className="text-xs leading-5 text-ink/65">
              The client&apos;s PMS client number is not entered here. After saving, record it once on the client record; agreements, rate imports and invoice checks all read it from there.
            </p>
          )}

          {client && onOpenRecords && (
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-field/60 px-4 py-3">
              <p className="text-xs leading-5 text-ink/65">
                Hierarchy, PMS and e-billing identifiers, billing coverage, approval requirements and AI policy are
                dated records with a source, kept on the client record.
              </p>
              <button
                type="button"
                onClick={onOpenRecords}
                className="shrink-0 text-xs font-bold text-ink underline underline-offset-2 hover:text-ink/70"
              >
                Open records
              </button>
            </div>
          )}

          <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={isSubmitting}
            >
              Save
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
