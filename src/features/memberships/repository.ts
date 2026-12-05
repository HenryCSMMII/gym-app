/**
 * CAPA: repository. Único acceso a la base de datos de la feature memberships.
 *
 * Lee también las tablas Member y Plan (solo los campos que necesita): las
 * features no importan código entre sí, pero un repository sí puede consultar
 * cualquier tabla. Ver docs/adr/0002-feature-memberships.md.
 */
import { type IsoDate, fromIsoDate, toIsoDate } from "@/lib/dates";
import { db } from "@/lib/db";

/** Membresía con fechas como "YYYY-MM-DD". */
export type MembershipRecord = {
  id: string;
  planId: string;
  planName: string;
  startDate: IsoDate;
  endDate: IsoDate;
  pricePaidCents: number;
};

/** Plan tal como lo necesita esta feature (para elegir y calcular fechas). */
export type PlanOption = {
  id: string;
  name: string;
  priceCents: number;
  durationDays: number;
  isActive: boolean;
};

const planOptionSelect = {
  id: true,
  name: true,
  priceCents: true,
  durationDays: true,
  isActive: true,
} as const;

/** De la más reciente a la más antigua. */
export async function findMembershipsByMemberId(
  memberId: string,
): Promise<MembershipRecord[]> {
  const rows = await db.membership.findMany({
    where: { memberId },
    select: {
      id: true,
      planId: true,
      startDate: true,
      endDate: true,
      pricePaidCents: true,
      plan: { select: { name: true } },
    },
    orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
  });
  return rows.map(({ plan, startDate, endDate, ...row }) => ({
    ...row,
    planName: plan.name,
    startDate: toIsoDate(startDate),
    endDate: toIsoDate(endDate),
  }));
}

export type MemberSummary = {
  fullName: string;
  status: "ACTIVE" | "INACTIVE";
};

export async function findMemberSummary(
  memberId: string,
): Promise<MemberSummary | null> {
  const member = await db.member.findUnique({
    where: { id: memberId },
    select: { firstName: true, lastName: true, status: true },
  });
  return member
    ? {
        fullName: `${member.firstName} ${member.lastName}`,
        status: member.status,
      }
    : null;
}

export async function findPlanOption(
  planId: string,
): Promise<PlanOption | null> {
  return db.plan.findUnique({
    where: { id: planId },
    select: planOptionSelect,
  });
}

/** Planes que se pueden asignar (activos), del más barato al más caro. */
export async function findActivePlanOptions(): Promise<PlanOption[]> {
  return db.plan.findMany({
    where: { isActive: true },
    select: planOptionSelect,
    orderBy: [{ priceCents: "asc" }, { name: "asc" }],
  });
}

/** ¿Alguna membresía del miembro se solapa con [startDate, endDate]? */
export async function hasOverlappingMembership(
  memberId: string,
  startDate: IsoDate,
  endDate: IsoDate,
): Promise<boolean> {
  const overlapping = await db.membership.findFirst({
    where: {
      memberId,
      startDate: { lte: fromIsoDate(endDate) },
      endDate: { gte: fromIsoDate(startDate) },
    },
    select: { id: true },
  });
  return overlapping !== null;
}

export async function insertMembership(data: {
  memberId: string;
  planId: string;
  startDate: IsoDate;
  endDate: IsoDate;
  pricePaidCents: number;
}): Promise<void> {
  await db.membership.create({
    data: {
      ...data,
      startDate: fromIsoDate(data.startDate),
      endDate: fromIsoDate(data.endDate),
    },
  });
}
