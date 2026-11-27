import { apiClient } from "@/lib/api/client";

/** R07: signed engagement letters and human-reviewed person matching, per negotiation. */

export interface EngagementLetter {
  uid: string;
  negotiationUid: string;
  engagementPackUid: string | null;
  fileUid: string;
  originalFileName: string;
  contentType: string;
  sizeBytes: number;
  sha256: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface LetterAcknowledgement {
  uid: string;
  negotiationUid: string;
  engagementPackUid: string;
  letterUid: string;
  letterSha256: string;
  packStatusBefore: string;
  acknowledgedBy: string;
  acknowledgedAt: string;
  note: string | null;
}

export interface LetterEntry {
  letter: EngagementLetter;
  acknowledgement: LetterAcknowledgement | null;
}

export interface LetterOverview {
  negotiationUid: string;
  engagementPackUid: string | null;
  packStatus: "DRAFT" | "SENT" | "ACKNOWLEDGED" | null;
  letters: LetterEntry[];
}

export type CandidateKind = "FIRM_USER" | "TIMEKEEPER";
export type MatchBasis = "EXACT" | "NORMALISED";
export type MatchDecision = "CONFIRMED" | "REJECTED";

export interface MatchCandidate {
  kind: CandidateKind;
  ref: string;
  name: string;
  detail: string | null;
}

export interface NameSuggestions {
  namedText: string;
  normalisedName: string;
  suggestions: { candidate: MatchCandidate; basis: MatchBasis }[];
}

export interface PersonMatch {
  uid: string;
  negotiationUid: string;
  letterUid: string | null;
  namedText: string;
  normalisedName: string;
  candidateKind: CandidateKind;
  candidateRef: string;
  candidateName: string;
  matchBasis: MatchBasis;
  decision: MatchDecision;
  note: string | null;
  reviewedBy: string;
  reviewedAt: string;
}

export interface PersonMatchOverview {
  negotiationUid: string;
  current: PersonMatch[];
  history: PersonMatch[];
}

const base = (negotiationUid: string) => `/api/v1/negotiations/${encodeURIComponent(negotiationUid)}`;

export async function listEngagementLetters(negotiationUid: string, signal?: AbortSignal) {
  return (await apiClient.get<LetterOverview>(`${base(negotiationUid)}/engagement-letters`, { signal })).data;
}

export async function uploadEngagementLetter(negotiationUid: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  return (
    await apiClient.post<LetterEntry>(`${base(negotiationUid)}/engagement-letters`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    })
  ).data;
}

export async function acknowledgeEngagementLetter(negotiationUid: string, letterUid: string, note?: string) {
  return (
    await apiClient.post<LetterEntry>(
      `${base(negotiationUid)}/engagement-letters/${encodeURIComponent(letterUid)}/acknowledge`,
      { note: note?.trim() || null },
    )
  ).data;
}

export async function downloadEngagementLetter(negotiationUid: string, letter: EngagementLetter) {
  const response = await apiClient.get<Blob>(
    `${base(negotiationUid)}/engagement-letters/${encodeURIComponent(letter.uid)}/download`,
    { responseType: "blob" },
  );
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = letter.originalFileName;
  link.click();
  URL.revokeObjectURL(url);
}

export async function suggestPersonMatches(negotiationUid: string, names: string[]) {
  return (await apiClient.post<NameSuggestions[]>(`${base(negotiationUid)}/person-matches/suggestions`, { names })).data;
}

export async function decidePersonMatch(
  negotiationUid: string,
  request: {
    letterUid: string | null;
    namedText: string;
    candidateKind: CandidateKind;
    candidateRef: string;
    decision: MatchDecision;
    note?: string;
  },
) {
  return (await apiClient.post<PersonMatch>(`${base(negotiationUid)}/person-matches`, request)).data;
}

export async function listPersonMatches(negotiationUid: string, signal?: AbortSignal) {
  return (await apiClient.get<PersonMatchOverview>(`${base(negotiationUid)}/person-matches`, { signal })).data;
}
