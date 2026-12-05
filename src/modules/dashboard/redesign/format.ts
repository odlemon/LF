/** Number formatting for the dashboard. Compact on the surface, the full value in a title or tooltip. */

export function compactMoney(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 }).format(value);
  } catch {
    return `${currency} ${Math.round(value).toLocaleString("en-US")}`;
  }
}

export function fullMoney(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${currency} ${Math.round(value).toLocaleString("en-US")}`;
  }
}

export const count = (n: number) => n.toLocaleString("en-US");

/** One decimal, like every other percentage on the dashboard. */
export const pct1 = (n: number) => `${n.toFixed(1)}%`;

/** Reads a figure such as "91%" or "60.6%" for a bar. Returns null for "--" and anything else. */
export function parsePercent(text: string | null | undefined): number | null {
  if (!text) return null;
  const m = /^(\d+(?:\.\d+)?)\s*%$/.exec(text.trim());
  return m ? Math.min(100, Number(m[1])) : null;
}

/** Monday to Sunday of the current week, for the This week heading. */
export function weekRange(now = new Date()): string {
  const day = (now.getDay() + 6) % 7;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  const f = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
  return `${f.format(start)} – ${f.format(end)}`;
}
