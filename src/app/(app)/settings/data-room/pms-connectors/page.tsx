"use client";

import { useMemo, useState } from "react";
import { HiOutlineSwitchHorizontal, HiPlus } from "react-icons/hi";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Tabs, type TabItem } from "@/components/ui/Tabs";
import { ClioManageSettings } from "@/modules/data-room/components/ClioManageSettings";
import { PmsConnectorFormModal } from "@/modules/data-room/components/PmsConnectorFormModal";
import {
  CONNECTOR_CATEGORIES,
  connectorCategoryLabel,
  connectorCategoryOf,
  connectorSystemLabel,
  type ConnectorCategory,
} from "@/modules/data-room/connectorCategories";
import { useDatasets, usePmsConnectors } from "@/modules/data-room/hooks/useDataRoom";
import type { CreatePmsConnectorCommand } from "@/modules/data-room/types";

type CategoryFilter = "ALL" | ConnectorCategory;

export default function PmsConnectorsPage() {
  const { connectors, isLoading, createConnector, syncNow, testConnection, refetch } = usePmsConnectors();
  const { datasets } = useDatasets({}, 0);
  const [showGeneric, setShowGeneric] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState<CategoryFilter>("ALL");

  // Counts mirror what each tab shows: the always-present Clio Manage card plus the listed connectors.
  const tabs = useMemo<TabItem<CategoryFilter>[]>(() => {
    const others = connectors.filter((item) => item.systemType !== "CLIO_MANAGE");
    const clioCategory = connectorCategoryOf("CLIO_MANAGE");
    return [
      { id: "ALL", label: "All", count: others.length + 1 },
      ...CONNECTOR_CATEGORIES.map((category) => ({
        id: category.id,
        label: category.label,
        count: others.filter((item) => connectorCategoryOf(item.systemType) === category.id).length
          + (category.id === clioCategory ? 1 : 0),
      })),
    ];
  }, [connectors]);

  // Clio Manage has its own guided card; everything else is listed here.
  const generic = connectors.filter((item) => item.systemType !== "CLIO_MANAGE");
  const listed = filter === "ALL" ? generic : generic.filter((item) => connectorCategoryOf(item.systemType) === filter);
  const showClio = filter === "ALL" || filter === connectorCategoryOf("CLIO_MANAGE");
  // On the practice management tab the Clio card already fills the view, so an empty list is omitted.
  const showList = !(filter === "PRACTICE_MANAGEMENT" && !isLoading && listed.length === 0);
  const listTitle = filter === "ALL" ? "Other connectors" : connectorCategoryLabel(filter);
  const listHint = filter === "ALL"
    ? "Connections to other billing systems and custom sources."
    : CONNECTOR_CATEGORIES.find((category) => category.id === filter)?.description;

  async function action(uid: string, operation: "test" | "sync") {
    setBusy(uid);
    setNotice("");
    try {
      if (operation === "test") {
        const result = await testConnection(uid);
        setNotice(result.reachable ? "Connection test passed." : "Connection test failed.");
      } else {
        await syncNow(uid);
        setNotice("Sync finished. Review the latest result below.");
        await refetch();
      }
    } catch { setNotice("The action could not be completed. Please try again."); }
    finally { setBusy(null); }
  }

  async function saveGeneric(command: CreatePmsConnectorCommand) {
    await createConnector(command);
    await refetch();
  }

  return (
    <div className="px-5 py-8 sm:px-8 max-w-[1400px] w-full mx-auto flex flex-col gap-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink tracking-tight">Connect your practice system</h1>
          <p className="text-sm text-ink/60 mt-1">The systems that supply your firm’s matter, time and billing data.</p>
        </div>
        <Button variant="primary" onClick={() => setShowGeneric(true)} className="self-start sm:self-center">
          <HiPlus className="w-4 h-4" />
          Add connector
        </Button>
      </div>

      <div className="max-w-full">
        <Tabs tabs={tabs} activeId={filter} onChange={setFilter} scrollable className="max-w-full" />
      </div>

      {/* Kept mounted while filtered out so unsaved Clio settings and sync polling survive a tab switch. */}
      <div className={showClio ? "" : "hidden"}>
        <ClioManageSettings datasets={datasets} connectors={connectors} loading={isLoading} refetch={refetch} />
      </div>

      {showList && (
        <section className="rounded-[2rem] border border-border/60 bg-surface p-6 shadow-sm sm:p-8" aria-labelledby="other-pms-title">
          <h2 id="other-pms-title" className="text-lg font-bold tracking-tight text-ink">{listTitle}</h2>
          {listHint && <p className="mt-1 text-sm text-ink/60">{listHint}</p>}

          {notice && <div role="status" className="mt-5"><Alert message={notice} /></div>}

          <div className="mt-6">
            {isLoading ? (
              <div aria-busy="true"><span className="sr-only">Loading connections…</span><div className="h-20 animate-pulse rounded-2xl bg-field" /></div>
            ) : listed.length === 0 ? (
              <EmptyState
                title={filter === "ALL" ? "No other connectors yet" : `No ${connectorCategoryLabel(filter).toLowerCase()} connected`}
                description="Use “Add connector” to connect another system."
                icon={<HiOutlineSwitchHorizontal className="w-5 h-5" />}
              />
            ) : (
              <div className="flex flex-col gap-3">
                {listed.map((item) => (
                  <article key={item.uid} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-field/30 p-4 sm:p-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-ink">{item.displayName}</h3>
                        <Badge>{connectorCategoryLabel(connectorCategoryOf(item.systemType))}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-ink/60">{connectorSystemLabel(item.systemType)} · {item.lastSyncStatus || "Never synced"}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary" disabled={busy === item.uid} onClick={() => void action(item.uid, "test")}>Test</Button>
                      <Button disabled={busy === item.uid} onClick={() => void action(item.uid, "sync")}>Sync now</Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      <PmsConnectorFormModal
        key={filter}
        isOpen={showGeneric}
        onClose={() => setShowGeneric(false)}
        onSave={saveGeneric}
        datasets={datasets}
        initialCategory={filter === "ALL" ? "OTHER" : filter}
      />
    </div>
  );
}
