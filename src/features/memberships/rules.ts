/**
 * Reglas puras de membresías (sin base de datos ni Next.js): se usan en el
 * service (servidor) y también en el formulario (navegador), para mostrar la
 * fecha de fin mientras se elige el plan.
 *
 * - Fechas inclusive: un plan de N días que empieza el día S termina el día
 *   S + N - 1 (30 días desde el 1 de enero → hasta el 30 de enero).
 * - Estado (calculado, no se guarda): UPCOMING (aún no empieza), ACTIVE,
 *   EXPIRING (vigente y termina dentro de 7 días o menos), EXPIRED o
 *   CANCELLED (la canceló el dueño; manda sobre las fechas).
 */
import { addDays, daysBetween, type IsoDate } from "@/lib/dates";

export const EXPIRING_SOON_DAYS = 7;

export type MembershipStatus =
  "UPCOMING" | "ACTIVE" | "EXPIRING" | "EXPIRED" | "CANCELLED";

export function endDateFor(startDate: IsoDate, durationDays: number): IsoDate {
  return addDays(startDate, durationDays - 1);
}

export function membershipStatus(
  membership: { startDate: IsoDate; endDate: IsoDate; cancelled?: boolean },
  today: IsoDate,
): { status: MembershipStatus; daysLeft: number } {
  const daysLeft = daysBetween(today, membership.endDate);
  if (membership.cancelled) return { status: "CANCELLED", daysLeft };
  if (daysBetween(today, membership.startDate) > 0) {
    return { status: "UPCOMING", daysLeft };
  }
  if (daysLeft < 0) return { status: "EXPIRED", daysLeft };
  if (daysLeft <= EXPIRING_SOON_DAYS) return { status: "EXPIRING", daysLeft };
  return { status: "ACTIVE", daysLeft };
}

/**
 * Inicio sugerido para una nueva membresía: el día siguiente al fin de la
 * última si aún no terminó (renovación sin cortes); si no, hoy.
 */
export function suggestedStartDate(
  memberships: { endDate: IsoDate }[],
  today: IsoDate,
): IsoDate {
  const latestEnd = memberships
    .map((membership) => membership.endDate)
    .sort()
    .at(-1);
  return latestEnd && latestEnd >= today ? addDays(latestEnd, 1) : today;
}
