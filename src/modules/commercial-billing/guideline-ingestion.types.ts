import type { Guideline, RuleKind } from "./preflight.types";

/* R11/R12 guideline document ingestion: runs, page quality, suggestions and their review. */

export type PageTextState = "TEXT_LAYER" | "NEEDS_OCR" | "OCR_TEXT" | "OCR_UNAVAILABLE" | "OCR_LOW_QUALITY" | "UNSUPPORTED" | "BLANK";
export type DocumentQuality = "FULL_TEXT" | "PARTIAL" | "NO_USABLE_TEXT" | "UNSUPPORTED";
export type StageStatus = "COMPLETED" | "WARNING" | "SKIPPED" | "DENIED" | "FAILED";
export type SuggestionType = "RULE" | "CONFLICT" | "UNMAPPED_CLAUSE" | "UNMAPPED_PAGE";
export type ExtractorSource = "DETERMINISTIC" | "MODEL";
export type DecisionAction = "ACCEPT" | "EDIT_AND_ACCEPT" | "REJECT" | "RESOLVE_CONFLICT" | "ACKNOWLEDGE";
export type TextSource = "TEXT_LAYER" | "OCR";

export interface IngestionRunSummary {
  uid: string;
  clientProfileUid: string;
  sourceDocumentUid: string;
  sourceFileName: string;
  sourceSha256: string;
  digestVerified: boolean;
  sourceFormat: "PDF" | "DOCX" | "UNKNOWN";
  documentQuality: DocumentQuality;
  pipelineVersion: string;
  extractorVersion: string;
  chunkerVersion: string;
  ocrEngine: string;
  modelExtractor: string | null;
  aiPolicyOutcome: string;
  aiPolicyLevel: string | null;
  aiPolicyVersion: number | null;
  aiDenialReason: string | null;
  modelCalls: number;
  modelFindingsDiscarded: number;
  pageCount: number;
  chunkCount: number;
  suggestionCount: number;
  openCount: number;
  startedBy: string;
  startedAt: string;
  completedAt: string;
}

export interface IngestionStage {
  name: string;
  status: StageStatus;
  detail: string;
}

export interface IngestionPage {
  pageNumber: number;
  decision: PageTextState;
  quality: PageTextState;
  textChars: number;
  hasImages: boolean;
  ocrConfidence: number | null;
  ocrEngine: string | null;
  textSha256: string | null;
  note: string | null;
}

export interface ProposedRule {
  category: string;
  ruleKind: RuleKind;
  subject: string;
  taskCode: string | null;
  rateCap: number | null;
  currency: string | null;
  parameters: Record<string, string>;
  summary: string;
}

export interface Citation {
  sourceDocumentUid: string;
  sourceSha256: string;
  fileName: string;
  pageNumber: number;
  clauseRef: string | null;
  chunkId: string | null;
  quote: string | null;
  textSource: TextSource | null;
  quoteVerified: boolean;
}

export interface Candidate {
  rule: ProposedRule;
  citation: Citation;
  confidence: number;
  source: ExtractorSource;
  extractorVersion: string;
  note: string | null;
}

export interface FinalRule {
  ruleKind: RuleKind;
  category: string | null;
  taskCode: string | null;
  rateCap: number | null;
  currency: string | null;
  sourceClause: string;
  citation: Citation | null;
  timekeeperClass?: string | null;
}

export interface SuggestionDecision {
  uid: string;
  action: DecisionAction;
  finalRule: FinalRule | null;
  chosenAlternative: number | null;
  reason: string | null;
  decidedBy: string;
  decidedAt: string;
}

export interface Suggestion {
  uid: string;
  runUid: string;
  type: SuggestionType;
  category: string | null;
  ruleKind: RuleKind | null;
  proposed: ProposedRule | null;
  citation: Citation;
  confidence: number;
  source: ExtractorSource;
  extractorVersion: string;
  alternatives: Candidate[];
  note: string | null;
  decision: SuggestionDecision | null;
  draftedGuidelineUid: string | null;
}

export interface IngestionRunDetail {
  run: IngestionRunSummary;
  stages: IngestionStage[];
  pages: IngestionPage[];
  suggestions: Suggestion[];
}

export interface RuleEdit {
  ruleKind?: RuleKind;
  taskCode?: string;
  rateCap?: number;
  currency?: string;
  sourceClause?: string;
}

export interface DecisionRequest {
  action: DecisionAction;
  reason?: string;
  chosenAlternative?: number;
  edit?: RuleEdit;
}

export interface CreateDraftFromSuggestions {
  effectiveFrom: string;
  effectiveTo?: string;
  suggestionUids?: string[];
}

export type DraftFromSuggestions = Guideline;

/** Rule lineage: published/drafted rule back to reviewer decision, suggestion, chunk, page and retained source document. */
export interface RuleLineage {
  guidelineUid: string;
  ruleUid: string;
  ruleIndex: number;
  decisionUid: string;
  action: DecisionAction;
  decisionReason: string | null;
  reviewedBy: string;
  decidedAt: string;
  suggestionUid: string;
  suggestionType: SuggestionType;
  confidence: number;
  extractorSource: ExtractorSource;
  extractorVersion: string;
  runUid: string;
  pipelineVersion: string;
  chunkUid: string | null;
  pageNumber: number;
  clauseRef: string | null;
  quote: string | null;
  sourceDocumentUid: string;
  sourceFileName: string;
  sourceSha256: string;
  draftedBy: string;
  draftedAt: string;
}
