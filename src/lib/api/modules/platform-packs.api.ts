import { apiClient } from "@/lib/api/client";

const path = "/api/v1/preflight/platform-packs";

export interface PlatformPackStatus {
  platform: string;
  name: string;
  packVersion: number;
  aliases: string[];
  ruleCount: number;
  confirmed: boolean;
  status: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  rejectionImportUid: string | null;
  mappedRows: number | null;
  notes: string | null;
}

export async function listPlatformPacks(signal?: AbortSignal) {
  return (await apiClient.get<PlatformPackStatus[]>(path, { signal })).data;
}

export async function confirmPlatformPack(platform: string, rejectionImportUid: string, notes: string) {
  return (await apiClient.post<PlatformPackStatus>(`${path}/${encodeURIComponent(platform)}/confirm`,
    { rejectionImportUid, notes, sourceReviewed: true })).data;
}
