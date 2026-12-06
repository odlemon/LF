import type { ClientCoverageSummary } from "./client-coverage.types";

type HierarchyFields = Pick<ClientCoverageSummary, "parentClientProfileUid" | "parentClientName" | "subEntityCount">;

/** List-column hierarchy text; agrees with the record: parent and sub-entities. */
export function hierarchyLabel(client: HierarchyFields): string {
  const parts: string[] = [];
  const parent = client.parentClientName || client.parentClientProfileUid;
  if (parent) parts.push(`Parent: ${parent}`);
  const count = client.subEntityCount ?? 0;
  if (count > 0) parts.push(`${count} sub-${count === 1 ? "entity" : "entities"}`);
  return parts.length > 0 ? parts.join(" · ") : "No recorded hierarchy";
}
