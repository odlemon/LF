import { useState, useEffect, useCallback, useMemo } from "react";
import { auditApi, PaginatedResponse } from "@/lib/api/modules/audit.api";
import { AuditEvent, AuditTrailFilter } from "../types";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/apiError";

/**
 * Hook to retrieve all paginated audit trail events with dynamic filtering.
 */
export function useAuditTrail(filters: AuditTrailFilter, page: number) {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [pagination, setPagination] = useState<Omit<PaginatedResponse<AuditEvent>, "content"> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const memoizedFilters = useMemo(() => {
    return {
      entityUid: filters.entityUid,
      actorUid: filters.actorUid,
      actionType: filters.actionType,
      resourceName: filters.resourceName,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
    };
  }, [
    filters.entityUid,
    filters.actorUid,
    filters.actionType,
    filters.resourceName,
    filters.dateFrom,
    filters.dateTo,
  ]);

  // The request whose fetch last settled; any other key means the first fetch for it is in flight.
  const requestKey = JSON.stringify({ ...memoizedFilters, page });
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  const isLoading = settledKey !== requestKey || reloading;

  const runFetch = useCallback(
    () =>
      auditApi.listEvents(memoizedFilters, page).then(
        (response) => {
          setEvents(response.content || []);
          setPagination({
            totalPages: response.totalPages,
            totalElements: response.totalElements,
            size: response.size,
            number: response.number,
          });
          setError(null);
        },
        (err: unknown) => {
          const msg = apiErrorMessage(err, "Failed to load audit events");
          setError(msg);
          toast.error(msg);
        }
      ),
    [memoizedFilters, page]
  );

  const fetchEvents = useCallback(() => {
    setReloading(true);
    return runFetch().finally(() => setReloading(false));
  }, [runFetch]);

  useEffect(() => {
    void runFetch().finally(() => setSettledKey(requestKey));

    if (typeof window !== "undefined") {
      const handleMutation = () => {
        setTimeout(() => {
          void fetchEvents();
        }, 300);
      };
      window.addEventListener("audit:mutated", handleMutation);
      return () => {
        window.removeEventListener("audit:mutated", handleMutation);
      };
    }
  }, [runFetch, fetchEvents, requestKey]);

  // Each fetch clears the previous error while it runs.
  return { events, pagination, isLoading, error: isLoading ? null : error, refetch: fetchEvents };
}

/**
 * Hook to retrieve details for a single audit trail log entry.
 */
export function useAuditEvent(uid: string) {
  const [event, setEvent] = useState<AuditEvent | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [settledUid, setSettledUid] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  const isLoading = settledUid !== uid || reloading;

  const runFetch = useCallback(
    () =>
      auditApi.getEvent(uid).then(
        (data) => {
          setEvent(data);
          setError(null);
        },
        (err: unknown) => {
          const msg = apiErrorMessage(err, "Failed to load audit event details");
          setError(msg);
          toast.error(msg);
        }
      ),
    [uid]
  );

  const fetchEvent = useCallback(async () => {
    if (!uid) return;
    setReloading(true);
    await runFetch().finally(() => setReloading(false));
  }, [uid, runFetch]);

  useEffect(() => {
    if (!uid) return;
    void runFetch().finally(() => setSettledUid(uid));
  }, [uid, runFetch]);

  return { event, isLoading, error: isLoading ? null : error, refetch: fetchEvent };
}

/**
 * Hook to retrieve the recent history of a specific entity.
 */
export function useEntityAuditTrail(entityUidInput: string, maxRows: number = 10, enabled: boolean = true) {
  // Without permission to read the audit trail the call would only 403; skip it.
  const entityUid = enabled ? entityUidInput : "";
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [settledUid, setSettledUid] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  // No entity means nothing to load: an empty, settled list.
  const isLoading = entityUid ? settledUid !== entityUid || reloading : false;

  const runFetch = useCallback(
    () =>
      auditApi.listEvents({ entityUid }, 0, maxRows).then(
        (response) => {
          setEvents(response.content || []);
          setError(null);
        },
        (err: unknown) => setError(apiErrorMessage(err, "Failed to load activity history"))
      ),
    [entityUid, maxRows]
  );

  const fetchEntityTrail = useCallback(async () => {
    if (!entityUid) return;
    setReloading(true);
    await runFetch().finally(() => setReloading(false));
  }, [entityUid, runFetch]);

  useEffect(() => {
    if (!entityUid) return;
    void runFetch().finally(() => setSettledUid(entityUid));

    if (typeof window !== "undefined") {
      const handleMutation = () => {
        setTimeout(() => {
          void fetchEntityTrail();
        }, 300);
      };
      window.addEventListener("audit:mutated", handleMutation);
      return () => {
        window.removeEventListener("audit:mutated", handleMutation);
      };
    }
  }, [entityUid, runFetch, fetchEntityTrail]);

  return {
    events: entityUid ? events : [],
    isLoading,
    error: isLoading ? null : error,
    refetch: fetchEntityTrail,
  };
}
