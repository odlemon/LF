import type { ClientPackTerm, ClientPackTermType } from "./check-catalogue.types";

const MONEY_TERM_TYPES = new Set<ClientPackTermType>(["EXPENSE_CAP", "BUDGET_AMOUNT", "RECEIPT_THRESHOLD"]);

/** Parse the client-pack editor syntax while preserving pipes that belong to a term's value. */
export function parseClientPackTermsText(text: string): ClientPackTerm[] {
  return text.split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith("//")).map((line) => {
    const sourceAt = line.indexOf("#");
    const body = sourceAt >= 0 ? line.slice(0, sourceAt).trim() : line;
    const sourceReference = sourceAt >= 0 ? line.slice(sourceAt + 1).trim() || null : null;
    const equalsAt = body.indexOf("=");
    if (equalsAt < 0) throw new Error(`"${line}" needs TYPE = value`);

    const type = body.slice(0, equalsAt).trim().toUpperCase() as ClientPackTermType;
    let valueText = body.slice(equalsAt + 1).trim();
    let amount: number | null = null;
    let currency: string | null = null;
    if (MONEY_TERM_TYPES.has(type)) {
      const moneyAt = valueText.lastIndexOf("|");
      if (moneyAt >= 0) {
        const money = valueText.slice(moneyAt + 1).trim().split(/\s+/);
        valueText = valueText.slice(0, moneyAt).trim();
        amount = money[0] ? Number(money[0]) : null;
        currency = money[1] ?? null;
      }
    }

    return { type, value: valueText || null, amount, currency, sourceReference };
  });
}
