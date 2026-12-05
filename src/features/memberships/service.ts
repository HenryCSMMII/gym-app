/**
 * CAPA: service. Reglas de negocio de las membresías.
 *
 * - Solo se asignan planes ACTIVOS a miembros ACTIVOS.
 * - Las membresías de un miembro no se solapan. Renovar = empezar el día
 *   siguiente a que termine la última.
 * - El precio se guarda en la membresía (por defecto, el del plan; se puede
 *   ajustar para descuentos) y no cambia si luego cambia el plan.
 * - Se paga COMPLETO y POR ADELANTADO al asignar: un solo pago por el precio,
 *   con su método (si el precio es 0, cortesía, no hay pago). No hay saldos.
 * - Un error se corrige cancelando la membresía (solo el dueño, con motivo):
 *   no se borra, su pago queda anulado y deja de contar (solapamientos,
 *   check-in, ingresos, renovaciones). Luego se asigna de nuevo.
 * - Fechas inclusive y estados (UPCOMING / ACTIVE / EXPIRING / EXPIRED): ver
 *   rules.ts (funciones puras, también usadas en el navegador).
 *
 * "Hoy" se recibe como parámetro (en la zona horaria del gimnasio): así las
 * reglas son funciones puras y fáciles de testear.
 */
import {
  addDays,
  addMonths,
  daysBetween,
  type IsoDate,
  startOfDayInTimeZone,
  startOfMonth,
} from "@/lib/dates";
import { err, ok, type Result } from "@/lib/result";

import * as repository from "./repository";
import type {
  MembershipListFilters,
  MembershipListRow,
  MembershipRecord,
  PlanOption,
  RenewalCandidate,
} from "./repository";
import {
  EXPIRING_SOON_DAYS,
  endDateFor,
  type MembershipStatus,
  membershipStatus,
  suggestedStartDate,
} from "./rules";
import {
  MEMBERSHIPS_PAGE_SIZE,
  type MembershipInput,
  type MembershipsQuery,
} from "./schemas";

export type { MembershipRecord, MembershipStatus, PlanOption };

export type MembershipWithStatus = MembershipRecord & {
  status: MembershipStatus;
  /** Días que faltan para que termine (0 = vence hoy). Negativo si venció. */
  daysLeft: number;
};

export type MembershipError =
  | "MEMBER_NOT_FOUND"
  | "MEMBER_INACTIVE"
  | "PLAN_NOT_FOUND"
  | "PLAN_INACTIVE"
  | "OVERLAPS"
  | "NOT_FOUND"
  | "ALREADY_CANCELLED";

export type MembershipsOverview = {
  memberName: string;
  memberIsActive: boolean;
  memberships: MembershipWithStatus[];
  /** Pagado en total (membresías no canceladas). */
  totalPaidCents: number;
  /** Planes que se pueden asignar ahora. */
  plans: PlanOption[];
  suggestedStartDate: IsoDate;
};

export async function getMembershipsOverview(
  memberId: string,
  today: IsoDate,
): Promise<Result<MembershipsOverview, MembershipError>> {
  const member = await repository.findMemberSummary(memberId);
  if (!member) return err("MEMBER_NOT_FOUND");

  const [records, plans] = await Promise.all([
    repository.findMembershipsByMemberId(memberId),
    repository.findActivePlanOptions(),
  ]);

  const valid = records.filter((record) => !record.cancelled);
  return ok({
    memberName: member.fullName,
    memberIsActive: member.status === "ACTIVE",
    memberships: records.map((record) => ({
      ...record,
      ...membershipStatus(record, today),
    })),
    totalPaidCents: valid.reduce((sum, r) => sum + r.priceCents, 0),
    plans,
    suggestedStartDate: suggestedStartDate(valid, today),
  });
}

/**
 * Asigna un plan y registra su pago completo (si el precio es > 0).
 * `recordedById`: el usuario que cobra (para el recibo).
 */
export async function assignMembership(
  memberId: string,
  input: MembershipInput,
  recordedById: string,
): Promise<
  Result<
    { planName: string; endDate: IsoDate; paymentId: string | null },
    MembershipError
  >
> {
  const [member, plan] = await Promise.all([
    repository.findMemberSummary(memberId),
    repository.findPlanOption(input.planId),
  ]);
  if (!member) return err("MEMBER_NOT_FOUND");
  if (member.status !== "ACTIVE") return err("MEMBER_INACTIVE");
  if (!plan) return err("PLAN_NOT_FOUND");
  if (!plan.isActive) return err("PLAN_INACTIVE");

  const endDate = endDateFor(input.startDate, plan.durationDays);
  if (
    await repository.hasOverlappingMembership(
      memberId,
      input.startDate,
      endDate,
    )
  ) {
    return err("OVERLAPS");
  }

  const { paymentId } = await repository.insertMembership({
    memberId,
    planId: plan.id,
    startDate: input.startDate,
    endDate,
    priceCents: input.priceCents,
    payment:
      input.priceCents > 0
        ? { amountCents: input.priceCents, method: input.method, recordedById }
        : undefined,
    actorId: recordedById,
  });
  return ok({ planName: plan.name, endDate, paymentId });
}

/** Cancela una membresía (y anula su pago). `actorId`: el dueño que cancela. */
export async function cancelMembership(
  membershipId: string,
  reason: string,
  actorId: string,
): Promise<Result<{ planName: string; memberId: string }, MembershipError>> {
  const membership = await repository.findMembershipForCancel(membershipId);
  if (!membership) return err("NOT_FOUND");
  if (membership.cancelled) return err("ALREADY_CANCELLED");

  await repository.markMembershipCancelled(membershipId, reason, actorId);
  return ok({ planName: membership.planName, memberId: membership.memberId });
}

// ── Lista global (/memberships) ────────────────────────────────────────────

export type MembershipListItem = MembershipListRow & {
  status: MembershipStatus;
  daysLeft: number;
};

export type MembershipsPage = {
  items: MembershipListItem[];
  total: number;
  page: number;
  pageCount: number;
  /** Cantidad por vista (con búsqueda y filtros aplicados), para las pestañas. */
  counts: Record<MembershipsQuery["view"], number>;
  /** Todos los planes, para el filtro por plan. */
  planOptions: PlanOption[];
};

const toCents = (dollars?: number) =>
  dollars === undefined ? undefined : Math.round(dollars * 100);

export async function listMemberships(
  query: MembershipsQuery,
  today: IsoDate,
): Promise<MembershipsPage> {
  const filters: MembershipListFilters = {
    memberText: query.q,
    planIds: query.plan,
    startFrom: query.startFrom,
    startTo: query.startTo,
    endFrom: query.endFrom,
    endTo: query.endTo,
    minPriceCents: toCents(query.minPrice),
    maxPriceCents: toCents(query.maxPrice),
  };
  const [{ rows, total }, counts, planOptions] = await Promise.all([
    repository.findMembershipsPage({
      view: query.view,
      filters,
      sort: query.sort ? { field: query.sort, dir: query.dir } : undefined,
      today,
      skip: (query.page - 1) * MEMBERSHIPS_PAGE_SIZE,
      take: MEMBERSHIPS_PAGE_SIZE,
    }),
    repository.countMembershipsByView(filters, today),
    repository.findAllPlanOptions(),
  ]);

  return {
    items: rows.map((row) => ({ ...row, ...membershipStatus(row, today) })),
    total,
    page: query.page,
    pageCount: Math.max(1, Math.ceil(total / MEMBERSHIPS_PAGE_SIZE)),
    counts,
    planOptions,
  };
}

// ── Indicadores del dashboard ──────────────────────────────────────────────

export type MembershipStats = {
  membersWithActiveMembership: number;
  activeMembers: number;
  endingThisWeek: number;
  revenueThisMonthCents: number;
  revenueLastMonthCents: number;
  /** "YYYY-MM-01" del mes anterior (para "vs November"). */
  lastMonth: IsoDate;
};

/**
 * Ingresos = lo COBRADO en el mes: pagos no anulados por su fecha de pago,
 * con los límites del mes en la zona horaria del gimnasio.
 */
export async function getMembershipStats(
  today: IsoDate,
  timeZone: string,
): Promise<MembershipStats> {
  const thisMonth = startOfMonth(today);
  const lastMonth = addMonths(today, -1);
  const nextMonth = addMonths(today, 1);
  const at = (iso: IsoDate) => startOfDayInTimeZone(iso, timeZone);

  const [withActive, active, endingSoon, revenueThis, revenueLast] =
    await Promise.all([
      repository.countMembersWithActiveMembership(today),
      repository.countActiveMembers(),
      repository.findUnrenewedMembershipsEndingBetween(
        today,
        addDays(today, EXPIRING_SOON_DAYS),
      ),
      repository.sumPaymentsReceivedBetween(at(thisMonth), at(nextMonth)),
      repository.sumPaymentsReceivedBetween(at(lastMonth), at(thisMonth)),
    ]);

  return {
    membersWithActiveMembership: withActive,
    activeMembers: active,
    endingThisWeek: endingSoon.length,
    revenueThisMonthCents: revenueThis,
    revenueLastMonthCents: revenueLast,
    lastMonth,
  };
}

export const LAPSED_WINDOW_DAYS = 30;

export type RenewalItem = RenewalCandidate & { daysLeft: number };

/**
 * A quién llamar: membresías sin renovar que terminan en los próximos 7 días,
 * y las que vencieron en los últimos 30 días sin renovar ("lapsed").
 */
export async function getRenewalLists(
  today: IsoDate,
): Promise<{ endingSoon: RenewalItem[]; lapsed: RenewalItem[] }> {
  const withDaysLeft = (candidate: RenewalCandidate): RenewalItem => ({
    ...candidate,
    daysLeft: daysBetween(today, candidate.endDate),
  });

  const [endingSoon, lapsed] = await Promise.all([
    repository.findUnrenewedMembershipsEndingBetween(
      today,
      addDays(today, EXPIRING_SOON_DAYS),
    ),
    repository.findUnrenewedMembershipsEndingBetween(
      addDays(today, -LAPSED_WINDOW_DAYS),
      addDays(today, -1),
    ),
  ]);

  return {
    endingSoon: endingSoon.map(withDaysLeft),
    // Los que vencieron más recientemente, primero.
    lapsed: lapsed.map(withDaysLeft).reverse(),
  };
}
