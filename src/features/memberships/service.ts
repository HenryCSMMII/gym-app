/**
 * CAPA: service. Reglas de negocio de las membresías.
 *
 * - Solo se asignan planes ACTIVOS a miembros ACTIVOS.
 * - Las membresías de un miembro no se solapan. Renovar = empezar el día
 *   siguiente a que termine la última.
 * - El precio acordado se guarda en la membresía (por defecto, el del plan;
 *   se puede ajustar para descuentos) y no cambia si luego cambia el plan.
 * - Al asignar se puede cobrar todo, una parte o nada: lo que falte queda
 *   como saldo (se cobra después desde la feature payments). Nunca más que
 *   el precio.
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
  | "OVERPAYMENT";

export type MembershipsOverview = {
  memberName: string;
  memberIsActive: boolean;
  memberships: MembershipWithStatus[];
  totalPaidCents: number;
  totalBalanceCents: number;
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

  return ok({
    memberName: member.fullName,
    memberIsActive: member.status === "ACTIVE",
    memberships: records.map((record) => ({
      ...record,
      ...membershipStatus(record, today),
    })),
    totalPaidCents: records.reduce((sum, r) => sum + r.paidCents, 0),
    totalBalanceCents: records.reduce((sum, r) => sum + r.balanceCents, 0),
    plans,
    suggestedStartDate: suggestedStartDate(records, today),
  });
}

/**
 * Asigna un plan y registra el pago inicial (si `amountPaidCents` > 0).
 * `recordedById`: el usuario que cobra (para el recibo).
 */
export async function assignMembership(
  memberId: string,
  input: MembershipInput,
  recordedById: string,
): Promise<
  Result<
    { planName: string; endDate: IsoDate; balanceCents: number },
    MembershipError
  >
> {
  if (input.amountPaidCents > input.priceCents) return err("OVERPAYMENT");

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

  await repository.insertMembership({
    memberId,
    planId: plan.id,
    startDate: input.startDate,
    endDate,
    priceCents: input.priceCents,
    initialPayment:
      input.amountPaidCents > 0
        ? {
            amountCents: input.amountPaidCents,
            method: input.method,
            recordedById,
          }
        : undefined,
  });
  return ok({
    planName: plan.name,
    endDate,
    balanceCents: input.priceCents - input.amountPaidCents,
  });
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
