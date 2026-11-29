/**
 * Per-browser notification preferences shared by the firm app and the client portal.
 *
 * The sound preference lives in localStorage under one key so both apps read the same
 * value wherever this browser is used. Sound is on unless the stored value is "off".
 * Everything here is safe to call during server rendering and when storage is blocked.
 */

export const SOUND_STORAGE_KEY = "lysp.notifications.sound";

const PREFS_CHANGE_EVENT = "lysp:notification-prefs-change";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function defaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readSoundEnabled(storage: StorageLike | null = defaultStorage()): boolean {
  try {
    return storage?.getItem(SOUND_STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function writeSoundEnabled(
  enabled: boolean,
  storage: StorageLike | null = defaultStorage()
): void {
  try {
    storage?.setItem(SOUND_STORAGE_KEY, enabled ? "on" : "off");
  } catch {
    /* storage blocked: the preference only lasts for this page view */
  }
  notifyNotificationPrefsChanged();
}

/** Fires on this window and on other tabs' storage changes, so every switch stays in sync. */
export function subscribeNotificationPrefs(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SOUND_STORAGE_KEY) onChange();
  };
  window.addEventListener(PREFS_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(PREFS_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function notifyNotificationPrefsChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(PREFS_CHANGE_EVENT));
}

export interface LiveAlertInput {
  /** The id was not known to this tab before. */
  isNew: boolean;
  /** The initial list has loaded, so new ids are genuinely new arrivals. */
  primed: boolean;
  read: boolean;
  /** The toastFilter of the surface (for example the portal's proposal alerts) accepts it. */
  passesFilter: boolean;
}

/** A notification that arrived live and is relevant to this surface. Drives the toast and desktop alert. */
export function isLiveAlert(input: LiveAlertInput): boolean {
  return input.isNew && input.primed && !input.read && input.passesFilter;
}

export interface ChimeInput extends LiveAlertInput {
  /** True only for notifications received on this browser's live stream, not relayed from another tab. */
  fromStream: boolean;
  soundEnabled: boolean;
}

/** Chime only for a live alert that came from the stream and while sound is on. */
export function shouldChime(input: ChimeInput): boolean {
  return isLiveAlert(input) && input.fromStream && input.soundEnabled;
}
