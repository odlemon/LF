"use client";

import { useState, useEffect, useCallback } from "react";
import { aiConfigApi } from "@/lib/api/modules/aiconfig.api";
import { AiProviderConfig, SaveAiProviderCommand, AiConnectionTestResult } from "../types";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/apiError";

function httpStatus(err: unknown): number | undefined {
  return (err as { response?: { status?: number } } | null)?.response?.status;
}

const PROVIDERS_FALLBACK = "Failed to load provider configurations";
const ACTIVE_FALLBACK = "Failed to load active provider";

export function useAiProviders() {
  const [providers, setProviders] = useState<AiProviderConfig[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProviders = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await aiConfigApi.listProviders();
      setProviders(data || []);
    } catch (err) {
      setError(apiErrorMessage(err, PROVIDERS_FALLBACK));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    aiConfigApi
      .listProviders()
      .then((data) => setProviders(data || []))
      .catch((err) => setError(apiErrorMessage(err, PROVIDERS_FALLBACK)))
      .finally(() => setIsLoading(false));
  }, []);

  return { providers, isLoading, error, refetch: fetchProviders };
}

export function useActiveProvider() {
  const [activeProvider, setActiveProvider] = useState<AiProviderConfig | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const handleActiveError = useCallback((err: unknown) => {
    if (httpStatus(err) === 404) {
      setActiveProvider(null);
    } else {
      setError(apiErrorMessage(err, ACTIVE_FALLBACK));
    }
  }, []);

  const fetchActive = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await aiConfigApi.getActiveProvider();
      setActiveProvider(data);
    } catch (err) {
      handleActiveError(err);
    } finally {
      setIsLoading(false);
    }
  }, [handleActiveError]);

  useEffect(() => {
    aiConfigApi
      .getActiveProvider()
      .then((data) => setActiveProvider(data))
      .catch(handleActiveError)
      .finally(() => setIsLoading(false));
  }, [handleActiveError]);

  return { activeProvider, isLoading, error, refetch: fetchActive };
}

export function useSaveProvider() {
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const saveProvider = useCallback(async (command: SaveAiProviderCommand) => {
    setIsSaving(true);
    try {
      const data = await aiConfigApi.saveProvider(command);
      toast.success("API key saved successfully");
      return data;
    } finally {
      setIsSaving(false);
    }
  }, []);

  return { saveProvider, isSaving };
}

export function useActivateProvider() {
  const [isActivating, setIsActivating] = useState<boolean>(false);

  const activateProvider = useCallback(async (uid: string, providerDisplayName: string) => {
    setIsActivating(true);
    try {
      const data = await aiConfigApi.activateProvider(uid);
      toast.success(`${providerDisplayName} is now active`);
      return data;
    } catch (err) {
      const errorMessage = apiErrorMessage(err, "Failed to activate provider");
      toast.error(errorMessage);
      throw err;
    } finally {
      setIsActivating(false);
    }
  }, []);

  return { activateProvider, isActivating };
}

export function useTestProvider() {
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<AiConnectionTestResult | null>(null);

  const testProvider = useCallback(async (uid: string) => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const result = await aiConfigApi.testProvider(uid);
      setTestResult(result);
      return result;
    } catch (err) {
      const errorResult: AiConnectionTestResult = {
        success: false,
        message: apiErrorMessage(err, "Test connection failed"),
        provider: "ANTHROPIC",
        modelName: "",
        responseTimeMs: 0,
      };
      setTestResult(errorResult);
      return errorResult;
    } finally {
      setIsTesting(false);
    }
  }, []);

  return { testProvider, isTesting, testResult };
}

export function useDeleteProvider() {
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const deleteProvider = useCallback(async (uid: string) => {
    setIsDeleting(true);
    try {
      await aiConfigApi.deleteProvider(uid);
      toast.success("Provider configuration removed");
    } catch (err) {
      if (httpStatus(err) === 409) {
        toast.error("Cannot remove the active provider");
      } else {
        toast.error(apiErrorMessage(err, "Failed to remove provider configuration"));
      }
      throw err;
    } finally {
      setIsDeleting(false);
    }
  }, []);

  return { deleteProvider, isDeleting };
}
