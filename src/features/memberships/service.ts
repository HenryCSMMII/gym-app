/**
 * CAPA: service. Reglas de negocio de las membresías.
 *
 * - Solo se asignan planes ACTIVOS a miembros ACTIVOS.
 * - Las membresías de un miembro no se solapan. Renovar = empezar el día
 *   siguiente a que termine la última.
 * - El precio pagado se guarda en la membresía (por defecto, el del plan; se
 *   puede ajustar para descuentos) y no cambia si luego cambia el plan.
 * - Fechas inclusive y estados (UPCOMING / ACTIVE / EXPIRING / EXPIRED): ver
 *   rules.ts (funciones puras, también usadas en el navegador).
 *
 * "Hoy" se recibe como parámetro (en la zona horaria del gimnasio): así las
 * reglas son funciones puras y fáciles de testear.
 */
import type { IsoDate } from "@/lib/dates";
import { err, ok, type Result } from "@/lib/result";

import * as repository from "./repository";
import type {
  MembershipListRow,
  MembershipRecord,
  PlanOption,
} from "./repository";
import {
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
  | "OVERLAPS";

export type MembershipsOverview = {
  memberName: string;
  memberIsActive: boolean;
  memberships: MembershipWithStatus[];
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

  return ok({
    memberName: member.fullName,
    memberIsActive: member.status === "ACTIVE",
    memberships: records.map((record) => ({
      ...record,
      ...membershipStatus(record, today),
    })),
    totalPaidCents: records.reduce((sum, r) => sum + r.pricePaidCents, 0),
    plans,
    suggestedStartDate: suggestedStartDate(records, today),
  });
}

export async function assignMembership(
  memberId: string,
  input: MembershipInput,
): Promise<Result<{ planName: string; endDate: IsoDate }, MembershipError>> {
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
    pricePaidCents: input.pricePaidCents,
  });
  return ok({ planName: plan.name, endDate });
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
  /** Cantidad por vista (con la búsqueda aplicada), para las pestañas. */
  counts: Record<MembershipsQuery["view"], number>;
};

export async function listMemberships(
  query: MembershipsQuery,
  today: IsoDate,
): Promise<MembershipsPage> {
  const [{ rows, total }, counts] = await Promise.all([
    repository.findMembershipsPage({
      view: query.view,
      text: query.q,
      today,
      skip: (query.page - 1) * MEMBERSHIPS_PAGE_SIZE,
      take: MEMBERSHIPS_PAGE_SIZE,
    }),
    repository.countMembershipsByView(query.q, today),
  ]);

  return {
    items: rows.map((row) => ({ ...row, ...membershipStatus(row, today) })),
    total,
    page: query.page,
    pageCount: Math.max(1, Math.ceil(total / MEMBERSHIPS_PAGE_SIZE)),
    counts,
  };
}
