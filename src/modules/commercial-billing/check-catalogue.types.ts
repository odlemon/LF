/** R15: the versioned Preflight check catalogue, platform packs and client packs (GET /api/v1/preflight/check-catalogue). */

export type CatalogueCategory =
  | "RATES_TIMEKEEPERS" | "MATTER_PO" | "ENTITY_TAX" | "CURRENCY_VAT" | "FIELD_LENGTHS" | "TIMEKEEPING" | "STAFFING"
  | "NARRATIVES" | "EXPENSES" | "BUDGETS" | "DEADLINES" | "CODES" | "EBILLING_FIELDS" | "COVERAGE";

export type CatalogueVerdict = "READY" | "HOLD" | "REVIEW";
export type OwnerRole = "BILLING" | "PARTNER" | "RATES_TEAM" | "CLIENT_RELATIONS";
export type CatalogueSourceType = "CSV" | "LEDES_1998B" | "LEDES_1998BI" | "DOCX";
export type RuleBasis = "CATALOGUE" | "CLIENT_PACK" | "PLATFORM_PACK";

export interface CheckDefinition {
  code: string;
  category: CatalogueCategory;
  defaultVerdict: CatalogueVerdict;
  ownerRole: OwnerRole;
  owner: string;
  title: string;
  nextAction: string;
  currencyBearing: boolean;
  inputFields: string[];
  appliesTo: CatalogueSourceType[];
  basis: RuleBasis;
  governingTerm: string | null;
  coverageGap: boolean;
  /** What the check does not read (other fields, attached documents, notes). */
  doesNotRead: string[];
  /** One sentence on what a finding of this check keeps of the narrative. */
  narrativeRetention: string;
}

export interface PlatformRule {
  ruleId: string;
  code: string;
  description: string;
  source: string;
  confirmation: "CONFIRMED" | "UNCONFIRMED";
  verdict: "HOLD" | "REVIEW";
}

export interface PlatformPack {
  id: string;
  name: string;
  version: number;
  aliases: string[];
  accepts: CatalogueSourceType[];
  rules: PlatformRule[];
  notes: string;
}

export type ClientPackTermType =
  | "BILLING_INCREMENT_HOURS" | "MAX_DAILY_HOURS" | "DAILY_HOURS_HARD_LIMIT" | "DAILY_HOURS_APPROVED_EXCEPTION"
  | "MAX_TIMEKEEPERS" | "GRADES_NOT_ALLOWED" | "EXPENSE_CAP"
  | "NON_BILLABLE_EXPENSE_CODES" | "BUDGET_AMOUNT" | "SUBMISSION_DEADLINE_DAYS" | "AGREED_CURRENCY"
  | "MATTER_REFERENCE_PATTERN" | "TAX_RATE_PERCENT" | "TAX_ID_REQUIRED" | "BLOCK_BILLING_PROHIBITED"
  | "NON_BILLABLE_ACTIVITY_KEYWORDS" | "NON_BILLABLE_EXPENSE_KEYWORDS" | "TRAVEL_RATE_PERCENT" | "MAX_HOURS_PER_ENTRY"
  | "NARRATIVE_MIN_WORDS" | "REQUIRED_CODES" | "STAFFING_LEVEL_MAX_PERCENT" | "RECEIPT_THRESHOLD"
  | "BUDGET_WARNING_PERCENT" | "INVOICE_DISCOUNT_PERCENT" | "TIMEKEEPER_APPROVAL_REQUIRED" | "RATE_APPROVAL_REQUIRED"
  | "PHASE_BUDGET_REQUIRED" | "EXPENSE_ALLOWANCE_REQUIRED" | "SCOPED_EXPENSE_EVIDENCE_REQUIRED";

export interface CheckCatalogue {
  version: number;
  checks: CheckDefinition[];
  platformPacks: PlatformPack[];
  clientPackTerms: ClientPackTermType[];
}

export interface ClientPackTerm {
  type: ClientPackTermType;
  value: string | null;
  amount: number | null;
  currency: string | null;
  sourceReference: string | null;
}

export interface ClientPack {
  uid: string;
  clientProfileUid: string;
  version: number;
  terms: ClientPackTerm[];
  note: string | null;
  publishedBy: string;
  publishedAt: string;
}

export interface PackApplication {
  kind: "CATALOGUE" | "CLIENT" | "GUIDELINE" | "PLATFORM";
  packId: string;
  packVersion: number;
  label: string;
  appliedAt: string;
}

export const CATEGORY_LABELS: Record<CatalogueCategory, string> = {
  RATES_TIMEKEEPERS: "Rates & timekeepers",
  MATTER_PO: "Matter & PO",
  ENTITY_TAX: "Entity & tax",
  CURRENCY_VAT: "Currency & VAT",
  FIELD_LENGTHS: "Field lengths",
  TIMEKEEPING: "Timekeeping",
  STAFFING: "Staffing",
  NARRATIVES: "Narratives",
  EXPENSES: "Expenses",
  BUDGETS: "Budgets",
  DEADLINES: "Deadlines",
  CODES: "Codes",
  EBILLING_FIELDS: "E-billing fields",
  COVERAGE: "Coverage gaps",
};

export const OWNER_ROLE_LABELS: Record<OwnerRole, string> = {
  BILLING: "Billing",
  PARTNER: "Partner",
  RATES_TEAM: "Rates team",
  CLIENT_RELATIONS: "Client relations",
};

/** Finding owner (stored on the finding) to the catalogue's owner role. */
export function ownerRoleOf(owner: string): OwnerRole {
  switch (owner) {
    case "PARTNER": return "PARTNER";
    case "RATEBOOK": return "RATES_TEAM";
    case "GUIDELINES":
    case "CLIENT_COVERAGE": return "CLIENT_RELATIONS";
    default: return "BILLING";
  }
}

export const SOURCE_TYPE_LABELS: Record<CatalogueSourceType, string> = {
  CSV: "CSV",
  LEDES_1998B: "LEDES 1998B",
  LEDES_1998BI: "LEDES 1998BI",
  DOCX: "Word (.docx)",
};

export const RULE_BASIS_LABELS: Record<RuleBasis, string> = {
  CATALOGUE: "Catalogue",
  CLIENT_PACK: "Client pack",
  PLATFORM_PACK: "Platform pack",
};

export type DraftStatus = "PENDING" | "PUBLISHED" | "STALE";

/** R15 four-eyes: a client pack draft awaiting publication by a different user. */
export interface ClientPackDraft {
  uid: string;
  clientProfileUid: string;
  baseVersion: number;
  terms: ClientPackTerm[];
  note: string | null;
  draftedBy: string;
  draftedAt: string;
  status: DraftStatus;
  publishedVersion: number | null;
}

/** A client-pack term the client's published guideline gives, with the clauses it came from. */
export interface GuidelineTerm {
  term: ClientPackTerm;
  clauses: string[];
  obligations: number;
}

/** What the published guideline gives a new client pack draft; nothing is saved. */
export interface GuidelineTermsProposal {
  clientProfileUid: string;
  guidelineUid: string | null;
  guidelineVersion: number | null;
  terms: GuidelineTerm[];
  manual: { clause: string | null; category: string | null; text: string }[];
  unstatedRequired: ClientPackTermType[];
}

export interface DiffEntry {
  key: string;
  before: string | null;
  after: string | null;
}

/** R15: rule/term-level difference between two versions of a client pack or guideline. */
export interface VersionDiff {
  subject: "client pack" | "guideline";
  clientProfileUid: string;
  fromVersion: number | null;
  toVersion: number | null;
  added: DiffEntry[];
  removed: DiffEntry[];
  changed: DiffEntry[];
  unchanged: number;
}

/** UAT 6.4: the proof that each catalogue check finds its seeded breach (GET /api/v1/preflight/check-catalogue/result-sheet). */
export type CheckResultStatus = "FOUND" | "MISSED" | "EXCEPTION" | "ERROR" | "NO_SCENARIO";

export interface CheckResultCell {
  status: CheckResultStatus;
  unexpected: number;
  reason?: string;
}

export interface CheckResultSheet {
  catalogueVersion: number;
  inScope: number;
  found: number;
  missed: number;
  exceptions: number;
  unexpectedFindings: number;
  findingsRaised: number;
  controlBills: number;
  controlFalsePositives: number;
  results: Record<string, Partial<Record<CatalogueSourceType, CheckResultCell>>>;
  markdown: string;
}
