import type { PmsSystemType } from "./types";

/**
 * Connector categories are a frontend-only grouping derived from `systemType`.
 * The API has no category field, so nothing here is sent to or read from the backend.
 */
export type ConnectorCategory = "PRACTICE_MANAGEMENT" | "BILLING" | "OTHER";

export const CONNECTOR_CATEGORIES: { id: ConnectorCategory; label: string; description: string }[] = [
  { id: "PRACTICE_MANAGEMENT", label: "Practice management", description: "Matters, time entries and contacts" },
  { id: "BILLING", label: "Billing & e-billing", description: "Financials, invoices and e-billing" },
  { id: "OTHER", label: "Other sources", description: "Custom APIs and data warehouse sources" },
];

/**
 * How a system is connected:
 * - OAUTH: has its own guided authorization flow (not created through the generic form)
 * - REST: created through the generic connector form
 * - UNAVAILABLE: known system type without a native connector yet
 */
export type ConnectorSetup = "OAUTH" | "REST" | "UNAVAILABLE";

/** The single source of truth mapping every connector system type to a category. */
export const CONNECTOR_SYSTEMS: Record<PmsSystemType, { label: string; category: ConnectorCategory; setup: ConnectorSetup }> = {
  CLIO_MANAGE: { label: "Clio Manage", category: "PRACTICE_MANAGEMENT", setup: "OAUTH" },
  INTAPP: { label: "Intapp", category: "PRACTICE_MANAGEMENT", setup: "UNAVAILABLE" },
  ADERANT: { label: "Aderant", category: "BILLING", setup: "UNAVAILABLE" },
  ELITE_3E: { label: "Elite 3E", category: "BILLING", setup: "UNAVAILABLE" },
  GENERIC_REST: { label: "Custom REST API", category: "OTHER", setup: "REST" },
};

export function connectorCategoryOf(systemType: string): ConnectorCategory {
  return CONNECTOR_SYSTEMS[systemType as PmsSystemType]?.category ?? "OTHER";
}

export function connectorCategoryLabel(category: ConnectorCategory): string {
  return CONNECTOR_CATEGORIES.find((item) => item.id === category)?.label ?? "Other sources";
}

export function connectorSystemLabel(systemType: string): string {
  return CONNECTOR_SYSTEMS[systemType as PmsSystemType]?.label ?? systemType.replaceAll("_", " ");
}
