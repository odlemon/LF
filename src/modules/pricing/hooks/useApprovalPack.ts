"use client";

import { useCallback, useEffect, useState } from "react";
import { getApprovalPack } from "@/modules/pricing/api";
import type { ApprovalPack } from "@/modules/pricing/types";
import { apiErrorMessage } from "@/lib/apiError";

interface AsyncState<T> {
  data: T | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useApprovalPack(
  scenarioUid: string | null | undefined
): AsyncState<ApprovalPack> {
  const [tick, setTick] = useState(0);
  const requestKey = JSON.stringify([scenarioUid, tick]);
  const [resolved, setResolved] = useState<{
    key: string;
    data: ApprovalPack | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!scenarioUid) return;
    let isActive = true;
    getApprovalPack(scenarioUid)
      .then((result) => {
        if (isActive) setResolved({ key: requestKey, data: result, error: null });
      })
      .catch((err) => {
        if (isActive)
          setResolved({
            key: requestKey,
            data: null,
            error: apiErrorMessage(err, "Failed to load approval pack"),
          });
      });
    return () => {
      isActive = false;
    };
  }, [scenarioUid, requestKey]);

  const refetch = useCallback(() => setTick((t) => t + 1), []);

  // Nothing to load without a scenario: settle straight to an empty result.
  if (!scenarioUid) return { data: null, isLoading: false, error: null, refetch };

  const isCurrent = resolved != null && resolved.key === requestKey;
  return {
    data: isCurrent ? resolved.data : null,
    isLoading: !isCurrent,
    error: isCurrent ? resolved.error : null,
    refetch,
  };
}
