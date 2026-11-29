"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  readSoundEnabled,
  subscribeNotificationPrefs,
  writeSoundEnabled,
} from "@/lib/notifications/preferences";
import {
  type DesktopAlertPermission,
  getDesktopAlertPermission,
  requestDesktopAlertPermission,
} from "@/lib/notifications/desktopAlerts";

/** Sound and desktop-alert preferences for this browser, kept in sync across every mounted user. */
export function useNotificationSound() {
  const soundEnabled = useSyncExternalStore(
    subscribeNotificationPrefs,
    () => readSoundEnabled(),
    () => true
  );
  const desktopPermission = useSyncExternalStore<DesktopAlertPermission>(
    subscribeNotificationPrefs,
    getDesktopAlertPermission,
    () => "unsupported"
  );
  const setSoundEnabled = useCallback((enabled: boolean) => {
    writeSoundEnabled(enabled);
  }, []);
  return {
    soundEnabled,
    setSoundEnabled,
    desktopPermission,
    requestDesktopAlerts: requestDesktopAlertPermission,
  };
}
