/** Formato de datos para mostrar en la UI. La app usa USD e inglés. */

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

/** 3500 → "$35.00" */
export function formatCents(cents: number): string {
  return usd.format(cents / 100);
}

/** 3500 → "35.00" (valor para un input de precio). */
export function centsToDecimalString(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** 1 → "1 day", 30 → "30 days" */
export function formatDays(days: number): string {
  return `${days} ${days === 1 ? "day" : "days"}`;
}
