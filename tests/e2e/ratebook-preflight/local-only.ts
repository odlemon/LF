import type { BrowserContext } from "@playwright/test";

const loopbackOrigin = /^http:\/\/(?:127\.0\.0\.1|\[::1\]):[1-9]\d{0,4}\/?$/;
const browserLocalhostOrigin = /^http:\/\/localhost:[1-9]\d{0,4}\/?$/;

export function requireLoopbackOrigin(name: string, value: string | undefined, browserLocalhost = false): string {
  if (!value || value.trim() !== value || (!loopbackOrigin.test(value) && !(browserLocalhost && browserLocalhostOrigin.test(value)))) {
    throw new Error(`${name} must be an explicit HTTP loopback origin with a port.`);
  }
  try {
    const url = new URL(value);
    if (!url.port) throw new Error("Default port is disallowed.");
    return url.origin;
  } catch {
    throw new Error(`${name} contains an invalid port.`);
  }
}

export function requireLocalUrl(origin: string, path: string): string {
  const url = new URL(path, origin);
  if (!path.startsWith("/") || path.startsWith("//") || url.origin !== origin) {
    throw new Error("Expected a path on the configured local origin.");
  }
  return url.href;
}

export async function restrictBrowserTo(context: BrowserContext, origins: string[]) {
  await context.route("**/*", async (route) => {
    if (origins.includes(new URL(route.request().url()).origin)) {
      await route.continue();
    } else {
      await route.abort("blockedbyclient");
    }
  });
  await context.routeWebSocket("**/*", (socket) => {
    const url = new URL(socket.url());
    if (url.protocol === "ws:" && origins.includes(`http://${url.host}`)) {
      socket.connectToServer();
    } else {
      return socket.close({ code: 1008, reason: "Local QA only" });
    }
  });
}
