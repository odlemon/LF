import type { FrontDoorFlagCode, FrontDoorPolicyFlag } from "@/lib/api/modules/front-door.api";

export const FLAG_LABELS: Record<FrontDoorFlagCode, string> = {
  RATE_ABOVE_GUIDELINE_CAP: "Above rate cap",
  RATE_CAP_CURRENCY_UNMATCHED: "Cap currency differs",
  RATE_CAP_LEVEL_UNMATCHED: "Level has no cap",
  UNAPPROVED_GRADE: "Unapproved grade",
  PO_REQUIRED_MISSING: "PO missing",
  GRADE_NOT_ALLOWED: "Grade not allowed",
  STAFFING_LIMIT_EXCEEDED: "Over staffing limit",
  APPROVAL_THRESHOLD_EXCEEDED: "Client approval needed",
  BUDGET_EXCEEDED: "Over client budget",
  WRITTEN_BUDGET_REQUIRED: "Written budget needed",
  PRIOR_APPROVAL_REQUIRED: "Prior approval needed",
  RATE_LOWERED_TO_CAP: "Rate lowered to cap",
  GRADE_SUBSTITUTED: "Grade substituted",
  TEAM_NOT_RECORDED: "Team size not entered",
  LIMIT_CURRENCY_UNMATCHED: "Limit in another currency",
  RATE_NOT_ON_CARD: "Rate not on the rate card",
  LINE_NOT_CHARGED: "Time at no charge",
  RATE_ABOVE_CARD: "Rate above the firm's card",
  RATE_OFF_CARD: "Rate set by hand",
  RATE_CARD_EXPIRES: "Rate card expires",
  TERMS_CHANGE_AHEAD: "Client terms change later",
};

export const SEVERITY_LABELS: Record<FrontDoorPolicyFlag["severity"], string> = {
  BLOCKER: "Blocks send",
  WARNING: "Acknowledge",
  REVIEW: "Review",
};
