/**
 * CAPA: repository. Único acceso a la base de datos de la feature memberships.
 *
 * Lee también las tablas Member y Plan (solo los campos que necesita): las
 * features no importan código entre sí, pero un repository sí puede consultar
 * cualquier tabla. Ver docs/adr/0002-feature-memberships.md.
 */
import { type IsoDate, fromIsoDate, toIsoDate } from "@/lib/dates";
import type { Prisma } from "@/generated/prisma/client";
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

// ── Lista global (/memberships) ────────────────────────────────────────────

/** Fila de la lista global de membresías. */
export type MembershipListRow = MembershipRecord & {
  memberId: string;
  memberName: string;
};

export type MembershipListView = "all" | "active" | "upcoming" | "expired";

/** Condición de fechas de cada vista, relativa a "hoy". */
function viewWhere(
  view: MembershipListView,
  today: IsoDate,
): Prisma.MembershipWhereInput {
  const day = fromIsoDate(today);
  switch (view) {
    case "active": // incluye las que vencen pronto
      return { startDate: { lte: day }, endDate: { gte: day } };
    case "upcoming":
      return { startDate: { gt: day } };
    case "expired":
      return { endDate: { lt: day } };
    case "all":
      return {};
  }
}

/** Cada palabra debe aparecer en el nombre/email del miembro o en el plan. */
function textWhere(text: string): Prisma.MembershipWhereInput {
  const terms = text.split(/\s+/).filter(Boolean);
  return {
    AND: terms.map((term) => ({
      OR: [
        { member: { firstName: { contains: term, mode: "insensitive" } } },
        { member: { lastName: { contains: term, mode: "insensitive" } } },
        { member: { email: { contains: term, mode: "insensitive" } } },
        { plan: { name: { contains: term, mode: "insensitive" } } },
      ],
    })),
  };
}

/** Orden más útil en cada vista. */
const viewOrder: Record<
  MembershipListView,
  Prisma.MembershipOrderByWithRelationInput[]
> = {
  // Las que vencen antes, primero (para renovar).
  active: [{ endDate: "asc" }, { id: "asc" }],
  // Las que empiezan antes, primero.
  upcoming: [{ startDate: "asc" }, { id: "asc" }],
  // Las que vencieron más recientemente, primero.
  expired: [{ endDate: "desc" }, { id: "asc" }],
  all: [{ startDate: "desc" }, { id: "asc" }],
};

export async function findMembershipsPage({
  view,
  text,
  today,
  skip,
  take,
}: {
  view: MembershipListView;
  text: string;
  today: IsoDate;
  skip: number;
  take: number;
}): Promise<{ rows: MembershipListRow[]; total: number }> {
  const where = { ...viewWhere(view, today), ...textWhere(text) };
  // Sin db.$transaction: Next rechaza su id aleatorio durante el prerender.
  const [rows, total] = await Promise.all([
    db.membership.findMany({
      where,
      select: {
        id: true,
        planId: true,
        memberId: true,
        startDate: true,
        endDate: true,
        pricePaidCents: true,
        plan: { select: { name: true } },
        member: { select: { firstName: true, lastName: true } },
      },
      orderBy: viewOrder[view],
      skip,
      take,
    }),
    db.membership.count({ where }),
  ]);

  return {
    rows: rows.map(({ plan, member, startDate, endDate, ...row }) => ({
      ...row,
      planName: plan.name,
      memberName: `${member.firstName} ${member.lastName}`,
      startDate: toIsoDate(startDate),
      endDate: toIsoDate(endDate),
    })),
    total,
  };
}

/** Cuántas membresías hay en cada vista (para las pestañas). */
export async function countMembershipsByView(
  text: string,
  today: IsoDate,
): Promise<Record<MembershipListView, number>> {
  const views = ["all", "active", "upcoming", "expired"] as const;
  const counts = await Promise.all(
    views.map((view) =>
      db.membership.count({
        where: { ...viewWhere(view, today), ...textWhere(text) },
      }),
    ),
  );
  return Object.fromEntries(
    views.map((view, i) => [view, counts[i]]),
  ) as Record<MembershipListView, number>;
}
