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

const dateFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  // Las fechas de membresía se guardan como DATE (medianoche UTC): formatear
  // en UTC evita que se muestren un día antes según la zona horaria.
  timeZone: "UTC",
});

/**
 * Para columnas DATE (sin hora), como las fechas de una membresía.
 * 2026-12-04 → "Dec 4, 2026"
 */
export function formatDate(date: Date): string {
  return dateFormat.format(date);
}

/**
 * Para instantes (fecha + hora, como createdAt): el día que era en
 * `timeZone` en ese momento. Pasa `env.APP_TIME_ZONE` desde el servidor.
 */
export function formatDayInTimeZone(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone,
  }).format(instant);
}

/** Hora de un instante en `timeZone`: "7:15 AM". */
export function formatTimeInTimeZone(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(instant);
}

const monthFormat = new Intl.DateTimeFormat("en-US", {
  month: "long",
  timeZone: "UTC",
});

/** "2026-11-01" (o un Date DATE en UTC) → "November" */
export function formatMonth(isoDate: string): string {
  return monthFormat.format(new Date(`${isoDate}T00:00:00.000Z`));
}
