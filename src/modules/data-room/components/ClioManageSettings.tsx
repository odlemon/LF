"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { HiChevronDown } from "react-icons/hi";
import { dataRoomApi } from "@/lib/api/modules/dataroom.api";
import { Alert } from "@/components/ui/Alert";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import type { ClioManageRegion, ClioSettingsView, Dataset, PmsConnectorConfig } from "../types";
import { connectorCategoryLabel, connectorCategoryOf } from "../connectorCategories";
import { ClioManageConnector } from "./ClioManageConnector";
import { SkeletonInline } from "@/components/ui/Skeleton";

const regions: Record<ClioManageRegion, { name: string; endpoint: string }> = {
  US: { name: "United States", endpoint: "https://app.clio.com/api/v4" },
  EU: { name: "Europe", endpoint: "https://eu.app.clio.com/api/v4" },
  CA: { name: "Canada", endpoint: "https://ca.app.clio.com/api/v4" },
  AU: { name: "Australia", endpoint: "https://au.app.clio.com/api/v4" },
};
const regionOptions = Object.entries(regions).map(([value, region]) => ({ value, label: region.name }));
const labelClass = "text-[10px] font-bold text-ink/60 uppercase tracking-wider pl-1 select-none";
const helpClass = "pl-1 text-xs text-ink/55 leading-relaxed";

export function ClioManageSettings({ datasets, connectors, loading, refetch }: {
  datasets: Dataset[];
  connectors: PmsConnectorConfig[];
  loading: boolean;
  refetch: () => Promise<void>;
}) {
  const [settings, setSettings] = useState<ClioSettingsView | null>(null);
  const [clientId, setClientId] = useState("");
  const [secret, setSecret] = useState("");
  const [region, setRegion] = useState<ClioManageRegion>("US");
  const [replaceSecret, setReplaceSecret] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showClientId, setShowClientId] = useState(false);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const connectionLabel = settings?.connectionStatus === "CONNECTED" ? "Account connected"
    : settings?.connectionStatus === "REAUTH_REQUIRED" ? "Reconnect required"
      : settings?.connectionStatus === "CONFIGURATION_ERROR" ? "Check app credentials"
      : settings?.connectionStatus === "DISCONNECTED" ? "Disconnected"
        : settings?.connectionStatus === "NOT_CONFIGURED" ? "Not configured" : "Not connected";
  const connectionVariant: BadgeVariant = settings?.connectionStatus === "CONNECTED" ? "success"
    : settings?.connectionStatus === "REAUTH_REQUIRED" || settings?.connectionStatus === "CONFIGURATION_ERROR" ? "warning" : "neutral";

  useEffect(() => {
    let mounted = true;
    dataRoomApi.getClioSettings().then((value) => {
      if (!mounted) return;
      setSettings(value);
      setClientId(value.clientId || "");
      if (value.region && value.region in regions) setRegion(value.region);
      // Region and redirect URL are part of first-time setup; afterwards they stay tucked away.
      setShowAdvanced(!value.configured);
    }).catch(() => { if (mounted) setFailed(true); }).finally(() => { if (mounted) setSettingsLoading(false); });
    return () => { mounted = false; };
  }, []);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!clientId.trim() || ((!settings?.configured || replaceSecret) && !secret.trim())) return;
    setSaving(true);
    setMessage("");
    try {
      const value = await dataRoomApi.saveClioSettings({ clientId: clientId.trim(), region, ...((!settings?.configured || replaceSecret) ? { clientSecret: secret } : {}) });
      setSettings(value);
      setClientId(value.clientId || clientId.trim());
      setReplaceSecret(false);
      setMessage("Clio settings saved. If credentials or region changed, reconnect your Clio account.");
    } catch {
      // Do not display provider or request details: they can contain sensitive data.
      setMessage("Could not save Clio settings. Check your details and try again.");
    } finally {
      setSecret("");
      setSaving(false);
    }
  }

  return <div className="flex flex-col gap-6">
    <section className="rounded-[2rem] border border-border/60 bg-surface shadow-sm" aria-labelledby="clio-settings-title">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border p-6 sm:px-8">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-white"><Image src="/clio-gem-blue.png" alt="Clio" width={28} height={28} data-testid="clio-brand-mark" /></span>
          <div className="min-w-0">
            <h2 id="clio-settings-title" className="text-lg font-bold tracking-tight text-ink">Clio Manage</h2>
            <p className="mt-0.5 text-sm text-ink/60">Matters and time entries, read-only.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge>{connectorCategoryLabel(connectorCategoryOf("CLIO_MANAGE"))}</Badge>
          {settingsLoading ? <SkeletonInline label="Loading settings" className="h-6 w-24 rounded-full" /> : <Badge variant={settings?.configured ? "primary" : "neutral"}>{failed ? "Unavailable" : settings?.configured ? "Configured" : "Not configured"}</Badge>}
          {/* Until the app is configured there is no connection state worth a second badge. */}
          {!settingsLoading && settings?.configured && <Badge variant={connectionVariant}>{connectionLabel}</Badge>}
        </div>
      </div>

      <div className="p-6 sm:p-8">
        <h3 className="text-sm font-bold text-ink">App credentials</h3>
        <p className="mt-1 text-xs text-ink/60">From your Clio Manage developer application.</p>

        {!settingsLoading && settings?.connectionStatus === "REAUTH_REQUIRED" && <div role="status" className="mt-5"><Alert variant="warning" message="Clio authorization needs to be renewed. Reconnect the account below." /></div>}
        {!settingsLoading && settings?.connectionStatus === "CONFIGURATION_ERROR" && <div role="status" className="mt-5"><Alert variant="warning" message="Clio rejected the application credentials. Check the saved client ID and secret, then reconnect." /></div>}

        {failed ? <div role="alert" className="mt-5"><Alert variant="error" message="Clio settings are unavailable. Check that the backend supports firm Clio configuration." /></div>
          : settingsLoading ? <div className="mt-6 grid gap-5 md:grid-cols-2" aria-busy="true"><span className="sr-only">Loading settings…</span><div className="h-9 animate-pulse rounded-full bg-field" /><div className="h-9 animate-pulse rounded-full bg-field" /></div>
          : <form onSubmit={save} className="mt-6 flex flex-col gap-5">
            <div className="grid gap-5 md:grid-cols-2 md:items-start">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="clio-client-id" className={labelClass}>Client ID</label>
                <div className="relative">
                  <Input id="clio-client-id" type={showClientId ? "text" : "password"} value={clientId} onChange={(e) => setClientId(e.target.value)} autoComplete="off" spellCheck={false} required className="pr-20" />
                  <button type="button" onClick={() => setShowClientId((shown) => !shown)} aria-controls="clio-client-id" aria-pressed={showClientId} className="absolute right-1 top-1 inline-flex h-7 items-center rounded-full border border-border bg-surface px-3 text-xs font-bold text-ink hover:bg-hover transition-colors cursor-pointer">{showClientId ? "Hide" : "Show"}</button>
                </div>
              </div>
              {settings?.configured && !replaceSecret ? <div className="flex flex-col gap-1.5">
                <span className={labelClass}>Client secret</span>
                <div className="flex items-center justify-between gap-3 h-9 rounded-full border border-border bg-field pl-5 pr-1">
                  <p className="truncate text-sm font-semibold text-ink/80">Client secret saved</p>
                  <button type="button" onClick={() => setReplaceSecret(true)} className="inline-flex h-7 shrink-0 items-center rounded-full border border-border bg-surface px-3.5 text-xs font-bold text-ink hover:bg-hover transition-colors cursor-pointer">Replace secret</button>
                </div>
                <p className={helpClass}>The saved secret is never displayed.</p>
              </div> : <div className="flex flex-col gap-1.5">
                <label htmlFor="clio-client-secret" className={labelClass}>{settings?.configured ? "Replacement client secret" : "Client secret"}</label>
                <Input id="clio-client-secret" type="password" value={secret} onChange={(e) => setSecret(e.target.value)} autoComplete="new-password" required />
                {settings?.configured && <button type="button" onClick={() => { setReplaceSecret(false); setSecret(""); }} className="self-start pl-1 text-xs font-bold text-ink/70 underline hover:text-ink cursor-pointer">Cancel replacement</button>}
              </div>}
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowAdvanced((open) => !open)}
                aria-expanded={showAdvanced}
                aria-controls="clio-advanced"
                className="inline-flex items-center gap-1.5 rounded-full px-1 text-xs font-bold text-ink/70 hover:text-ink transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
              >
                <HiChevronDown className={`h-4 w-4 transition-transform duration-200 ${showAdvanced ? "rotate-180" : ""}`} />
                Region &amp; redirect URL
                {!showAdvanced && <span className="font-semibold text-ink/50">· {regions[region].name}</span>}
              </button>
              <div id="clio-advanced" className={showAdvanced ? "mt-4 grid gap-5 md:grid-cols-2 md:items-start" : "hidden"}>
                <div className="flex flex-col gap-1.5">
                  <Select
                    id="clio-region"
                    label="Clio account region"
                    ariaLabel="Clio account region"
                    options={regionOptions}
                    value={region}
                    onChange={(value) => setRegion(value as ClioManageRegion)}
                  />
                  <p className={`${helpClass} break-all`}>Endpoint: {regions[region].endpoint}</p>
                </div>
                {settings?.callbackUrl && <div className="flex flex-col gap-1.5">
                  <label htmlFor="clio-callback" className={labelClass}>Redirect URL for your Clio app</label>
                  <Input id="clio-callback" readOnly value={settings.callbackUrl} onFocus={(e) => e.currentTarget.select()} />
                  <p className={helpClass}>Add this to the redirect URLs in your Clio developer application.</p>
                </div>}
              </div>
            </div>

            {message && <p role="status" className="pl-1 text-xs font-semibold text-ink/75">{message}</p>}
            <div className="flex justify-end border-t border-border pt-5">
              <Button type="submit" variant={settings?.configured ? "secondary" : "primary"} loading={saving}>{saving ? "Saving…" : "Save settings"}</Button>
            </div>
          </form>}
      </div>
    </section>
    <ClioManageConnector settings={settings} datasets={datasets} connectors={connectors} loading={loading} refetch={refetch} />
  </div>;
}
