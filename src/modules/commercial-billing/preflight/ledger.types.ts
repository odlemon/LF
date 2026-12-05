/* R21/R22: invoice outcome ledger. Mirrors OutcomeLedgerModels in lysp-backend. */

export const LEDGER_EVENT_TYPES = [
  "SUBMITTED", "RESUBMITTED", "FIRST_RESPONSE", "REJECTED", "ACCEPTED", "REDUCED",
  "PAYMENT_RECEIVED", "PAYMENT_REVERSED", "REFUND_ISSUED",
] as const;
/** OUTCOME_VOIDED is appended by a correction and points at the event it supersedes; it is never chosen in the form. */
export type LedgerEventType = (typeof LEDGER_EVENT_TYPES)[number] | "OUTCOME_VOIDED";

export const MONEY_EVENT_TYPES: readonly LedgerEventType[] = ["PAYMENT_RECEIVED", "PAYMENT_REVERSED", "REFUND_ISSUED"];

export const SOURCE_NAMESPACES = ["MANUAL", "EBILLING_PLATFORM", "BANK", "PMS", "CLIENT_PORTAL"] as const;
export type SourceNamespace = (typeof SOURCE_NAMESPACES)[number];

export const FX_RATE_SOURCES = ["ECB", "BANK", "MANUAL"] as const;
export type FxRateSource = (typeof FX_RATE_SOURCES)[number];

export const REDUCTION_KINDS = ["CLIENT_REDUCTION", "WRITE_DOWN", "WRITE_OFF"] as const;
export type ReductionKind = (typeof REDUCTION_KINDS)[number];

export type LedgerStatus = "UNSUBMITTED" | "SUBMITTED" | "REJECTED" | "PARTIALLY_PAID" | "PAID" | "OVERPAID" | "DISPUTED";
export type RealizationLabel = "RECONCILED" | "UNVERIFIED";

export type ReceiptAllocation = {
  uid: string;
  receiptSourceSystem: string;
  receiptTransactionId: string;
  receiptCurrency: string;
  receiptAmount: number;
  allocatedAmount: number;
  receiptAllocatedTotal: number;
  receiptInvoiceCount: number;
};

export type LedgerEvent = {
  uid: string;
  checkUid: string;
  checkRevision: number | null;
  type: LedgerEventType;
  occurredOn: string;
  amount: number | null;
  currency: string;
  settledAmountInvoiceCurrency: number | null;
  fxRate: number | null;
  fxRateSource: FxRateSource | null;
  fxRateDate: string | null;
  reversesEventUid: string | null;
  reasonCode: string | null;
  reasonText: string | null;
  reductionKind: ReductionKind | null;
  source: string;
  sourceNamespace: SourceNamespace | null;
  sourceSystem: string | null;
  sourceTransactionId: string | null;
  sourceReference: string | null;
  observedAt: string | null;
  importRunId: string | null;
  idempotencyKey: string | null;
  allocation: ReceiptAllocation | null;
  recordedBy: string;
  recordedAt: string;
  invoiceUid?: string | null;
  invoiceReference?: string | null;
};

/** The API returns the event's own fields plus plain-language warnings (empty list = none). */
export type RecordedLedgerEvent = LedgerEvent & { warnings: string[] };

export type OutcomeCorrection = {
  supersedesEventUid: string;
  reasonText: string;
  reasonCode?: string;
  occurredOn?: string;
  idempotencyKey?: string;
};

export type LedgerEngagement = { uid: string; status: string; matterTitle: string | null; acknowledgedAt: string | null };
export type LedgerAgreement = {
  agreementUid: string;
  version: number;
  status: string;
  matterReference: string | null;
  engagementPackUid: string | null;
  engagement: LedgerEngagement | null;
};
export type LedgerRevision = {
  checkUid: string;
  revision: number;
  latest: boolean;
  receivedAt: string;
  invoiceAmount: number | null;
  matterReference: string | null;
  entityProfileUid: string | null;
  agreements: LedgerAgreement[];
};

export type UnverifiedReason = { code: string; message: string; eventUids: string[] };

export type Reconciliation = {
  currency: string;
  billed: number | null;
  billedCheckUid: string | null;
  reduced: number;
  accepted: number | null;
  expected: number | null;
  received: number;
  reversed: number;
  refunded: number;
  paidNet: number;
  /** Equal to paidNet only when realizationLabel is RECONCILED; null otherwise. */
  realizedPaid: number | null;
  balance: number | null;
  status: LedgerStatus;
  realizationLabel: RealizationLabel;
  reasons: UnverifiedReason[];
  /** A payment recorded by a firm user without a bank or platform transaction id: counted, but unverified. */
  paymentsUnverified?: boolean;
  unverifiedPaymentEventUids?: string[];
};

export type InvoiceLedger = {
  invoice: { uid: string; invoiceReference: string; currency: string; clientProfileUid: string; clientName: string | null };
  events: LedgerEvent[];
  revisions: LedgerRevision[];
  reconciliation: Reconciliation;
};

export type RecordLedgerEvent = {
  type: LedgerEventType;
  checkUid?: string;
  occurredOn: string;
  amount?: number | string;
  currency?: string;
  fxRate?: number | string;
  fxRateSource?: FxRateSource;
  fxRateDate?: string;
  settledAmountInvoiceCurrency?: number | string;
  reversesEventUid?: string;
  reasonCode?: string;
  reasonText?: string;
  reductionKind?: ReductionKind;
  sourceNamespace?: SourceNamespace;
  sourceSystem?: string;
  sourceTransactionId?: string;
  sourceReference?: string;
  observedAt?: string;
  importRunId?: string;
  idempotencyKey?: string;
  receipt?: { receiptSourceSystem?: string; receiptTransactionId: string; receiptAmount: number | string };
};
