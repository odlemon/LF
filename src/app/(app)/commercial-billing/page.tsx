import { CommercialBillingWorkspace } from "@/modules/commercial-billing/CommercialBillingWorkspace";

type BillingQuery = Promise<Record<string, string | string[] | undefined>>;

export default async function CommercialBillingPage({ searchParams }: { searchParams: BillingQuery }) {
  const { view, agreement, engagement, client, check, guidelineRun } = await searchParams;

  return (
    <CommercialBillingWorkspace
      view={view === "ratebook" || view === "preflight" || view === "invoices" || view === "approvals" || view === "clients" || view === "reports" || view === "variance" ? view : undefined}
      agreementUid={typeof agreement === "string" ? agreement : undefined}
      negotiationUid={typeof engagement === "string" ? engagement : undefined}
      clientUid={typeof client === "string" ? client : undefined}
      checkUid={typeof check === "string" ? check : undefined}
      runUid={typeof guidelineRun === "string" ? guidelineRun : undefined}
    />
  );
}
