"use client";

import React, { useState } from "react";
import { HiChevronDown } from "react-icons/hi";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { Dataset, CreatePmsConnectorCommand, PmsSystemType } from "../types";
import { CONNECTOR_CATEGORIES, CONNECTOR_SYSTEMS, type ConnectorCategory } from "../connectorCategories";

interface PmsConnectorFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (command: CreatePmsConnectorCommand) => Promise<unknown>;
  datasets: Dataset[];
  /** Category preselected when the modal opens (e.g. the active category filter). */
  initialCategory?: ConnectorCategory;
}

const AUTH_TYPES = [
  { value: "API_KEY", label: "API key (bearer token)" },
  { value: "NONE", label: "No authentication" },
];

const CATEGORY_OPTIONS = CONNECTOR_CATEGORIES.map((item) => ({ value: item.id, label: item.label, description: item.description }));

const labelClass = "text-[10px] font-bold text-ink/60 uppercase tracking-wider pl-1 select-none";

function systemsFor(category: ConnectorCategory) {
  return (Object.keys(CONNECTOR_SYSTEMS) as PmsSystemType[]).filter((type) => CONNECTOR_SYSTEMS[type].category === category);
}

export function PmsConnectorFormModal({ isOpen, onClose, onSave, datasets, initialCategory = "OTHER" }: PmsConnectorFormModalProps) {
  // The page remounts this modal (via `key`) when the preselected category changes.
  const [category, setCategory] = useState<ConnectorCategory>(initialCategory);
  const [systemType, setSystemType] = useState<PmsSystemType | "">(() => {
    const systems = systemsFor(initialCategory);
    return systems.length === 1 ? systems[0] : "";
  });
  const [displayName, setDisplayName] = useState("");
  const [datasetUid, setDatasetUid] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [authType, setAuthType] = useState<"API_KEY" | "NONE">("API_KEY");
  const [apiKey, setApiKey] = useState("");
  const [syncIntervalHours, setSyncIntervalHours] = useState("24");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chooseCategory = (next: ConnectorCategory) => {
    const systems = systemsFor(next);
    setCategory(next);
    // Preselect when the category has a single system; otherwise the admin picks.
    setSystemType(systems.length === 1 ? systems[0] : "");
    setError(null);
  };

  const datasetOptions = datasets.map((d) => ({ value: d.uid, label: d.name }));
  const systemOptions = systemsFor(category).map((type) => ({
    value: type,
    label: CONNECTOR_SYSTEMS[type].label,
    description:
      CONNECTOR_SYSTEMS[type].setup === "OAUTH" ? "Guided authorization"
        : CONNECTOR_SYSTEMS[type].setup === "UNAVAILABLE" ? "Native connector not available yet"
          : "Scheduled sync from a REST endpoint",
  }));
  const setup = systemType ? CONNECTOR_SYSTEMS[systemType].setup : null;
  const canCreate = setup === "REST";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreate || !systemType) return;
    if (!displayName.trim() || !datasetUid || !baseUrl.trim()) {
      setError("Display name, target dataset, and API endpoint URL are required.");
      return;
    }
    if (authType === "API_KEY" && !apiKey.trim()) {
      setError("Enter the API key, or switch to \"No authentication\" if this endpoint doesn't require one.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      await onSave({
        displayName,
        systemType,
        datasetUid,
        baseUrl,
        apiKey: authType === "API_KEY" ? apiKey.trim() : undefined,
        syncIntervalHours: Number(syncIntervalHours) || 24,
      });
      setDisplayName("");
      setDatasetUid("");
      setBaseUrl("");
      setAuthType("API_KEY");
      setApiKey("");
      setSyncIntervalHours("24");
      setShowAdvanced(false);
      onClose();
    } catch (err: unknown) {
      setError((err instanceof Error && err.message) || "Failed to create connector.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add connector" size="xl">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <p className="text-xs text-ink/60 leading-relaxed -mt-1">
          Choose the kind of system, then where its data should land.
        </p>

        {error && <div role="alert"><Alert variant="error" message={error} /></div>}

        <div className="grid gap-5 sm:grid-cols-2">
          <Select
            label="Category"
            ariaLabel="Category"
            required
            options={CATEGORY_OPTIONS}
            value={category}
            onChange={(val) => chooseCategory(val as ConnectorCategory)}
          />
          <Select
            label="System"
            ariaLabel="System"
            required
            options={systemOptions}
            value={systemType}
            onChange={(val) => { setSystemType(val as PmsSystemType); setError(null); }}
            placeholder="Select a system..."
          />
        </div>

        {setup === "OAUTH" && (
          <Alert message="Clio Manage connects through secure authorization. Close this window and use the Clio Manage card on this page." />
        )}
        {setup === "UNAVAILABLE" && systemType && (
          <Alert message={`A native ${CONNECTOR_SYSTEMS[systemType].label} connector isn't available yet. If it exposes a REST API, choose Other sources → Custom REST API.`} />
        )}

        {canCreate && (
          <>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pms-display-name" className={labelClass}>Display Name <span className="text-red-600 dark:text-red-400">*</span></label>
              <Input
                id="pms-display-name"
                aria-label="Display Name"
                type="text"
                required
                placeholder="e.g. Aderant Sync — Corporate"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            <Select
              label="Target Dataset"
              ariaLabel="Target Dataset"
              required
              options={datasetOptions}
              value={datasetUid}
              onChange={(val) => setDatasetUid(val)}
              placeholder={datasetOptions.length === 0 ? "No datasets yet — create one first" : "Select a dataset..."}
            />

            <div className="flex flex-col gap-1.5">
              <label htmlFor="pms-base-url" className={labelClass}>API Endpoint URL <span className="text-red-600 dark:text-red-400">*</span></label>
              <Input
                id="pms-base-url"
                aria-label="API Endpoint URL"
                type="text"
                required
                placeholder="e.g. https://api.yourpms.com/v1"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
              />
            </div>

            <Select
              label="Authentication"
              ariaLabel="Authentication"
              required
              options={AUTH_TYPES}
              value={authType}
              onChange={(val) => setAuthType(val as "API_KEY" | "NONE")}
            />

            {authType === "API_KEY" && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pms-api-key" className={labelClass}>API Key <span className="text-red-600 dark:text-red-400">*</span></label>
                <Input
                  id="pms-api-key"
                  aria-label="API Key"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="Stored encrypted — never echoed back"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                />
              </div>
            )}

            <div>
              <button
                type="button"
                onClick={() => setShowAdvanced((open) => !open)}
                aria-expanded={showAdvanced}
                aria-controls="pms-advanced"
                className="inline-flex items-center gap-1.5 rounded-full px-1 text-xs font-bold text-ink/70 hover:text-ink transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
              >
                <HiChevronDown className={`w-4 h-4 transition-transform duration-200 ${showAdvanced ? "rotate-180" : ""}`} />
                Advanced
                {!showAdvanced && <span className="font-semibold text-ink/50">· syncs every {Number(syncIntervalHours) || 24}h</span>}
              </button>
              <div id="pms-advanced" className={showAdvanced ? "mt-4 flex flex-col gap-1.5" : "hidden"}>
                <label htmlFor="pms-sync-interval" className={labelClass}>Sync Interval (hours)</label>
                <Input
                  id="pms-sync-interval"
                  aria-label="Sync Interval (hours)"
                  type="number"
                  min="1"
                  value={syncIntervalHours}
                  onChange={(e) => setSyncIntervalHours(e.target.value)}
                />
              </div>
            </div>
          </>
        )}

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-border shrink-0">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
            {canCreate ? "Cancel" : "Close"}
          </Button>
          {canCreate && (
            <Button type="submit" variant="primary" loading={isSubmitting}>
              Create Connector
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
}
