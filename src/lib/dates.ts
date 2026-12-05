/**
 * Fechas de calendario sin hora, como strings "YYYY-MM-DD" (ISO).
 *
 * Trabajar con strings evita los errores típicos de zona horaria de `Date`
 * (que siempre tiene hora). Las columnas DATE de Prisma llegan como `Date` a
 * medianoche UTC: convertir con `toIsoDate` / `fromIsoDate`.
 */

export type IsoDate = string;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/** true si es "YYYY-MM-DD" y una fecha real (rechaza 2026-02-30). */
export function isIsoDate(value: string): value is IsoDate {
  if (!ISO_DATE.test(value)) return false;
  const date = fromIsoDate(value);
  // Mes/día fuera de rango (2026-13-01) da una fecha inválida; uno que no
  // existe (2026-02-30) "se desborda" a otro día: ambos se rechazan.
  return !Number.isNaN(date.getTime()) && toIsoDate(date) === value;
}

/** Date (medianoche UTC, como devuelve Prisma para DATE) → "YYYY-MM-DD". */
export function toIsoDate(date: Date): IsoDate {
  return date.toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" → Date a medianoche UTC (para guardar en una columna DATE). */
export function fromIsoDate(iso: IsoDate): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

/** Suma (o resta) días de calendario. */
export function addDays(iso: IsoDate, days: number): IsoDate {
  return toIsoDate(new Date(fromIsoDate(iso).getTime() + days * DAY_MS));
}

/** Días desde `from` hasta `to` (positivo si `to` es posterior). */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round(
    (fromIsoDate(to).getTime() - fromIsoDate(from).getTime()) / DAY_MS,
  );
}

/** La fecha de hoy en una zona horaria (p. ej. la del gimnasio). */
export function todayInTimeZone(timeZone: string, now = new Date()): IsoDate {
  // en-CA formatea como YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
