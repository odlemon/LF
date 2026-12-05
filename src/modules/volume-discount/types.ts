export interface VolumeDiscountProgram {
  uid: string;
  firmUid: string;
  clientProfileUid: string;
  currency: string;
  periodStart: string;
  periodEnd: string;
  status: "DRAFT" | "ACTIVE" | "EXPIRED" | "SUSPENDED";
  scope?: ProgrammeScope | null;
}

export interface DiscountTier {
  uid: string;
  programUid: string;
  tierName: string;
  spendThreshold: number;
  discountPct: number;
  sortOrder: number;
}

export interface ClientSpendRecord {
  uid: string;
  programUid: string;
  invoiceReference?: string;
  /** Null for a restricted viewer while the visible decided count is below the minimum. */
  amount: number | null;
  currency: string;
  spendDate: string;
  source: "MANUAL" | "AUTOMATED" | "INVOICE";
  basis?: "BILLED" | "CASH" | "MANUAL" | "DEMO";
  ledgerEventUid?: string | null;
  sample?: boolean;
  /** Group programmes: the client (parent or subsidiary) that the invoice belongs to. */
  sourceClientName?: string | null;
  /** D-103: typed-in spend; never verified against an invoice. */
  manual?: boolean;
  verified?: boolean;
  countedTowardsTier?: boolean;
  label?: string | null;
}

export interface TierChangeEvent {
  uid: string;
  programUid: string;
  clientProfileUid: string;
  oldTierUid?: string;
  newTierUid?: string;
  triggeredBySpendUid?: string;
  cumulativeSpendAtChange: number;
  retroactiveAdjustmentAmount: number;
  createdAt: string;
}

export interface DiscountAdjustment {
  uid: string;
  programUid: string;
  clientProfileUid: string;
  tierChangeEventUid: string;
  amount: number;
  currency: string;
  status: "PENDING" | "ISSUED" | "CANCELLED";
  issuedAt?: string;
}

export interface VolumeDiscountDashboard {
  programUid: string;
  clientProfileUid: string;
  status: "DRAFT" | "ACTIVE" | "EXPIRED" | "SUSPENDED";
  currency: string;
  periodStart: string;
  periodEnd: string;
  /** Billed spend of accepted invoices net of reductions, plus manual entries. Cash is not counted. */
  cumulativeSpend: number | null;
  /** Payments received for this programme; shown beside the tier measure, never counted in it. */
  cashReceived?: number;
  /** Billed or manual spend records behind the tier measure; 0 means no billed spend is recorded. */
  billedSpendRecords?: number;
  currentTierUid?: string;
  currentTierName?: string;
  currentDiscountPct: number | null;
  nextTierUid?: string;
  nextTierName?: string;
  nextThreshold?: number;
  nextDiscountPct?: number;
  savingsToDate: number;
  issuedCreditAmount: number;
  pendingCreditAmount: number;
  totalSpendRecords: number;
  /** True when spend already qualifies for a tier not yet booked as a TierChangeEvent. */
  tierChangePending: boolean;
  /** Every tier this client has crossed, and the credit each crossing created. */
  tierCrossings: TierCrossing[];
  /** UAT4: fewer decided invoices than the minimum, so no tier or credit is calculated. */
  insufficientInvoices?: boolean;
  decidedInvoiceCount?: number;
  minimumInvoices?: number;
  insufficientInvoicesMessage?: string | null;
  /** Some entities of a group programme are walled off from you: only the entities you can see are counted. */
  restrictedView?: boolean;
  restrictedViewNote?: string | null;
  /** Invoices in other currencies left out of this programme; never converted. */
  skippedForCurrency?: SkippedForCurrency | null;
  /** True when the programme carries seeded sample spend; sample figures are not counted. */
  sampleData?: boolean;
  /** Invoices recorded so far; shown when the amounts are withheld for too few invoices. */
  recordedInvoiceCount?: number;
  /** Which clients the programme counts; present on group programmes. */
  scope?: ProgrammeScope | null;
  /** D-103: typed-in spend listed but not counted because too few invoices are decided. */
  manualSpendNotCounted?: number | null;
  /** D-103: typed-in spend included now that the minimum is met. */
  manualSpendIncluded?: number | null;
  manualSpendNote?: string | null;
  excludedBeforePeriod?: number;
  excludedAfterPeriod?: number;
  excludedOutcomesNote?: string | null;
}

export interface ProgrammeScope {
  includesSubsidiaries: boolean;
  note?: string | null;
  clients: { clientProfileUid: string; name: string; decidedInvoices: number; billedSpend: number | null }[];
}

export interface SkippedForCurrency {
  count: number;
  byCurrency: { currency: string; invoiceCount: number; amount: number }[];
  note?: string | null;
}

/**
 * One tier upgrade. The credit tops the client's earlier spend up to the new tier's rate —
 * spend invoiced after the crossing already carries that rate, so it is not credited again.
 */
export interface TierCrossing {
  eventUid: string;
  fromTierName?: string | null;
  toTierName: string;
  cumulativeSpendAtChange: number;
  retroactiveAdjustmentAmount: number;
  adjustmentStatus?: string | null;
  /** Seed or sample row; never counted. */
  sample?: boolean;
  occurredAt: string;
}

export interface CreateVolumeDiscountProgramCommand {
  clientProfileUid: string;
  currency: string;
  periodStart: string;
  periodEnd: string;
  tiers: TierCommand[];
}

export interface UpdateVolumeDiscountProgramCommand {
  currency: string;
  periodStart: string;
  periodEnd: string;
  tiers: TierCommand[];
}

export interface TierCommand {
  tierName: string;
  spendThreshold: number;
  discountPct: number;
  sortOrder: number;
}

export interface AddSpendRecordCommand {
  invoiceReference?: string;
  amount: number;
  currency: string;
  spendDate: string;
  source?: "MANUAL" | "AUTOMATED";
}

export interface PanelAgreement {
  uid: string;
  firmUid: string;
  programUid: string;
  clientProfileUid: string;
  agreementPeriodStart: string;
  agreementPeriodEnd: string;
  renewalDate?: string | null;
  mfnEnabled: boolean;
  secondmentCreditHours: number;
  secondmentCreditHoursUsed: number;
}

export interface CreatePanelAgreementCommand {
  agreementPeriodStart: string;
  agreementPeriodEnd: string;
  renewalDate?: string;
  mfnEnabled: boolean;
  secondmentCreditHours: number;
}

export interface MfnCheckResult {
  compliant: boolean | null;
  thisClientDiscountPct: number | null;
  bestComparableDiscountPct: number | null;
  bestComparableProgramUid?: string | null;
  comparable?: boolean;
  note?: string | null;
}
