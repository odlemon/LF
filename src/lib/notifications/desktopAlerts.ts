import { notifyNotificationPrefsChanged } from "./preferences";

export type DesktopAlertPermission = NotificationPermission | "unsupported";

export function getDesktopAlertPermission(): DesktopAlertPermission {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

/**
 * Asks the browser for permission to show OS alerts. Must only be called from a click
 * handler; the browser also ignores the request when it is not user-initiated.
 */
export async function requestDesktopAlertPermission(): Promise<DesktopAlertPermission> {
  if (getDesktopAlertPermission() === "unsupported") return "unsupported";
  let result: NotificationPermission;
  try {
    result = await Notification.requestPermission();
  } catch {
    result = Notification.permission;
  }
  notifyNotificationPrefsChanged();
  return result;
}

/** Shows an OS alert only while the document is hidden and permission has been granted. */
export function showDesktopAlert(n: { id: string; title: string; body?: string | null }): void {
  if (typeof document === "undefined" || !document.hidden) return;
  if (getDesktopAlertPermission() !== "granted") return;
  try {
    const alert = new Notification(n.title, {
      body: n.body ?? undefined,
      // Same tag per notification, so the tab and any other tab collapse into one OS alert.
      tag: n.id,
    });
    alert.onclick = () => {
      window.focus();
      alert.close();
    };
  } catch {
    /* some mobile browsers only allow notifications through a service worker */
  }
}
