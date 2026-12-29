/** Show enough precision to make a genuine sub-penny hourly difference readable in a rate finding. */
export function rateMoney(amount: number, currency: string, locale?: string): string {
  const currencyDigits = new Intl.NumberFormat(locale, { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: currencyDigits,
    maximumFractionDigits: Math.max(currencyDigits, 4),
  }).format(amount);
}
