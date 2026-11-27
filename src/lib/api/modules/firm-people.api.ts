import { apiClient } from "@/lib/api/client";

export interface FirmPerson {
  uid: string;
  name: string;
}

const PEOPLE = "/api/v1/commercial-billing/people";
/** Must match FirmPeopleController.MAX_UIDS on the backend. */
export const MAX_PEOPLE_PER_REQUEST = 100;

/** Resolves firm user uids (recorded on Ratebook/Preflight records) to display names. Firm-scoped server side. */
export async function resolveFirmPeople(uids: string[]) {
  return (await apiClient.get<FirmPerson[]>(PEOPLE, { params: { uids: uids.join(",") } })).data;
}
