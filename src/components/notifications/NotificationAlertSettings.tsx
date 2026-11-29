"use client";

import { useNotificationSound } from "@/hooks/useNotificationSound";

/**
 * Per-browser alert controls shared by the firm preferences page and the portal settings page.
 * Both read the same storage key, so a change made in either app applies to both.
 */
export function NotificationAlertSettings() {
  const { soundEnabled, setSoundEnabled, desktopPermission, requestDesktopAlerts } =
    useNotificationSound();

  let desktopDescription: string;
  switch (desktopPermission) {
    case "granted":
      desktopDescription =
        "On. You get an OS alert for new notifications while this tab is in the background.";
      break;
    case "denied":
      desktopDescription =
        "Blocked by your browser. Allow notifications for this site in its settings to turn them on.";
      break;
    case "unsupported":
      desktopDescription = "This browser does not support desktop alerts.";
      break;
    default:
      desktopDescription =
        "Get an OS alert for new notifications while this tab is in the background.";
  }

  return (
    <section aria-labelledby="notification-alerts-heading">
      <p
        id="notification-alerts-heading"
        className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60"
      >
        Alerts on this device
      </p>
      <div className="mt-3 divide-y divide-border/50 border-y border-border/50">
        <div className="flex items-start justify-between gap-4 py-3.5">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink" id="notification-sound-label">
              Notification sound
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink/60">
              Play a short chime when a new notification arrives. Applies to the bell in both
              the firm app and the client portal.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={soundEnabled}
            aria-labelledby="notification-sound-label"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`relative mt-0.5 h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
              soundEnabled ? "bg-ink" : "bg-border"
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-canvas shadow transition-transform ${
                soundEnabled ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-4 py-3.5">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">Desktop alerts</p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink/60">{desktopDescription}</p>
          </div>
          {desktopPermission === "default" && (
            <button
              type="button"
              onClick={() => void requestDesktopAlerts()}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              Enable desktop alerts
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
