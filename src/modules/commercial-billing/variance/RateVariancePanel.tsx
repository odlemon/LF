"use client";

import { useState } from "react";
import { HiUpload } from "react-icons/hi";
import { Select } from "@/components/ui/Select";
import { Tabs } from "@/components/ui/Tabs";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/lib/utils/permissions";
import { Button, PanelHeader, helpClassName, panelClassName, useBillingClients } from "../billing-ui";
import { DiscrepancyQueue } from "./DiscrepancyQueue";
import { ExtractRunsList } from "./ExtractRunsList";
import { ExtractUploadDrawer } from "./ExtractUploadDrawer";
import { MeasuresCard } from "./MeasuresCard";
import { ResolutionDrawer } from "./ResolutionDrawer";

type Section = "queue" | "runs";

/** R23: billed rates from the PMS checked against Ratebook, the rates-team queue and realization measures. */
export function RateVariancePanel() {
  const canWrite = usePermission(PERMISSIONS.RATEBOOK_WRITE);
  const clients = useBillingClients();
  const [clientUid, setClientUid] = useState("");
  const [section, setSection] = useState<Section>("queue");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = () => setRefreshKey((key) => key + 1);

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section className={`${panelClassName} space-y-5`}>
        <PanelHeader
          eyebrow="Rates team"
          title="Rate variance"
          description="Billed rates from the practice management system, checked line by line against the agreed rate in Ratebook."
          actions={canWrite && (
            <Button onClick={() => setUploadOpen(true)}>
              <HiUpload aria-hidden="true" className="mr-1.5 size-4" />Upload extract
            </Button>
          )}
        />
        <div className="grid min-w-0 gap-2 sm:max-w-sm">
          <Select
            ariaLabel="Client"
            value={clientUid}
            onChange={setClientUid}
            options={[{ value: "", label: "All clients" }, ...clients.map((client) => ({ value: client.uid, label: client.name }))]}
          />
        </div>
        <Tabs<Section>
          tabs={[{ id: "queue", label: "Discrepancy queue" }, { id: "runs", label: "Extract runs" }]}
          activeId={section}
          onChange={setSection}
          scrollable
        />
        {section === "queue"
          ? <DiscrepancyQueue clientProfileUid={clientUid} refreshKey={refreshKey} onOpen={setOpenItem} />
          : <ExtractRunsList clientProfileUid={clientUid} refreshKey={refreshKey} />}
      </section>

      {clientUid ? <MeasuresCard key={clientUid} clientProfileUid={clientUid} refreshKey={refreshKey} /> : (
        <p className={`${helpClassName} px-1`}>Choose a client to see billed, agreed-equivalent and realized figures per currency.</p>
      )}

      <ExtractUploadDrawer
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        clients={clients}
        defaultClientUid={clientUid || undefined}
        onUploaded={refresh}
      />
      <ResolutionDrawer itemUid={openItem} canWrite={canWrite} onClose={() => setOpenItem(null)} onChanged={refresh} />
    </div>
  );
}
