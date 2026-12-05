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
export type MembershipListSort = "member" | "plan" | "start" | "end" | "paid";

/** Filtros de la lista (todos opcionales y combinables). */
export type MembershipListFilters = {
  /** Búsqueda por miembro: cada palabra en el nombre, apellido o email. */
  memberText: string;
  planIds: string[];
  startFrom?: IsoDate;
  startTo?: IsoDate;
  endFrom?: IsoDate;
  endTo?: IsoDate;
  minPaidCents?: number;
  maxPaidCents?: number;
};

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

const dateRange = (from?: IsoDate, to?: IsoDate) =>
  from || to
    ? {
        ...(from ? { gte: fromIsoDate(from) } : {}),
        ...(to ? { lte: fromIsoDate(to) } : {}),
      }
    : undefined;

function filtersWhere(
  filters: MembershipListFilters,
): Prisma.MembershipWhereInput[] {
  const terms = filters.memberText.split(/\s+/).filter(Boolean);
  const where: Prisma.MembershipWhereInput[] = terms.map((term) => ({
    member: {
      OR: [
        { firstName: { contains: term, mode: "insensitive" } },
        { lastName: { contains: term, mode: "insensitive" } },
        { email: { contains: term, mode: "insensitive" } },
      ],
    },
  }));
  if (filters.planIds.length > 0) {
    where.push({ planId: { in: filters.planIds } });
  }
  const start = dateRange(filters.startFrom, filters.startTo);
  if (start) where.push({ startDate: start });
  const end = dateRange(filters.endFrom, filters.endTo);
  if (end) where.push({ endDate: end });
  if (
    filters.minPaidCents !== undefined ||
    filters.maxPaidCents !== undefined
  ) {
    where.push({
      pricePaidCents: {
        ...(filters.minPaidCents !== undefined
          ? { gte: filters.minPaidCents }
          : {}),
        ...(filters.maxPaidCents !== undefined
          ? { lte: filters.maxPaidCents }
          : {}),
      },
    });
  }
  return where;
}

/** Orden por defecto de cada vista (si el usuario no eligió columna). */
const viewOrder: Record<
  MembershipListView,
  Prisma.MembershipOrderByWithRelationInput[]
> = {
  // Las que vencen antes, primero (para renovar).
  active: [{ endDate: "asc" }],
  // Las que empiezan antes, primero.
  upcoming: [{ startDate: "asc" }],
  // Las que vencieron más recientemente, primero.
  expired: [{ endDate: "desc" }],
  all: [{ startDate: "desc" }],
};

function sortOrder(
  sort: MembershipListSort,
  dir: "asc" | "desc",
): Prisma.MembershipOrderByWithRelationInput[] {
  switch (sort) {
    case "member":
      return [{ member: { lastName: dir } }, { member: { firstName: dir } }];
    case "plan":
      return [{ plan: { name: dir } }, { startDate: "desc" }];
    case "start":
      return [{ startDate: dir }];
    case "end":
      return [{ endDate: dir }];
    case "paid":
      return [{ pricePaidCents: dir }, { startDate: "desc" }];
  }
}

export async function findMembershipsPage({
  view,
  filters,
  sort,
  today,
  skip,
  take,
}: {
  view: MembershipListView;
  filters: MembershipListFilters;
  sort?: { field: MembershipListSort; dir: "asc" | "desc" };
  today: IsoDate;
  skip: number;
  take: number;
}): Promise<{ rows: MembershipListRow[]; total: number }> {
  const where = { AND: [viewWhere(view, today), ...filtersWhere(filters)] };
  const orderBy = [
    ...(sort ? sortOrder(sort.field, sort.dir) : viewOrder[view]),
    { id: "asc" as const }, // desempate estable para paginar
  ];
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
      orderBy,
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

/** Cuántas membresías hay en cada vista, con los filtros aplicados (pestañas). */
export async function countMembershipsByView(
  filters: MembershipListFilters,
  today: IsoDate,
): Promise<Record<MembershipListView, number>> {
  const views = ["all", "active", "upcoming", "expired"] as const;
  const counts = await Promise.all(
    views.map((view) =>
      db.membership.count({
        where: { AND: [viewWhere(view, today), ...filtersWhere(filters)] },
      }),
    ),
  );
  return Object.fromEntries(
    views.map((view, i) => [view, counts[i]]),
  ) as Record<MembershipListView, number>;
}

/** Todos los planes (también inactivos), para el filtro por plan. */
export async function findAllPlanOptions(): Promise<PlanOption[]> {
  return db.plan.findMany({
    select: planOptionSelect,
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });
}

// ── Indicadores del dashboard ──────────────────────────────────────────────

/** Miembros activos con una membresía vigente hoy. */
export function countMembersWithActiveMembership(
  today: IsoDate,
): Promise<number> {
  const day = fromIsoDate(today);
  return db.member.count({
    where: {
      status: "ACTIVE",
      memberships: { some: { startDate: { lte: day }, endDate: { gte: day } } },
    },
  });
}

/** Miembros con estado ACTIVE (tengan o no membresía vigente). */
export function countActiveMembers(): Promise<number> {
  return db.member.count({ where: { status: "ACTIVE" } });
}

/** Suma de lo pagado en membresías registradas (vendidas) en [from, to). */
export async function sumPricePaidSoldBetween(
  from: Date,
  to: Date,
): Promise<number> {
  const result = await db.membership.aggregate({
    where: { createdAt: { gte: from, lt: to } },
    _sum: { pricePaidCents: true },
  });
  return result._sum.pricePaidCents ?? 0;
}

/** Membresía a renovar, con los datos para contactar al miembro. */
export type RenewalCandidate = {
  id: string;
  memberId: string;
  memberName: string;
  email: string;
  phone: string | null;
  planName: string;
  endDate: IsoDate;
};

/**
 * Membresías que terminan entre `from` y `to` (inclusive) y que son la ÚLTIMA
 * de su miembro (es decir, aún no renovó). Solo miembros activos.
 */
export async function findUnrenewedMembershipsEndingBetween(
  from: IsoDate,
  to: IsoDate,
): Promise<RenewalCandidate[]> {
  const rows = await db.membership.findMany({
    where: {
      endDate: { gte: fromIsoDate(from), lte: fromIsoDate(to) },
      member: { status: "ACTIVE" },
    },
    select: {
      id: true,
      memberId: true,
      endDate: true,
      plan: { select: { name: true } },
      member: {
        select: { firstName: true, lastName: true, email: true, phone: true },
      },
    },
    orderBy: [{ endDate: "asc" }, { id: "asc" }],
  });
  if (rows.length === 0) return [];

  // Fin de la última membresía de cada uno: si es posterior, ya renovó.
  const latest = await db.membership.groupBy({
    by: ["memberId"],
    where: { memberId: { in: rows.map((row) => row.memberId) } },
    _max: { endDate: true },
  });
  const latestEnd = new Map(
    latest.map((group) => [group.memberId, group._max.endDate?.getTime()]),
  );

  return rows
    .filter((row) => latestEnd.get(row.memberId) === row.endDate.getTime())
    .map((row) => ({
      id: row.id,
      memberId: row.memberId,
      memberName: `${row.member.firstName} ${row.member.lastName}`,
      email: row.member.email,
      phone: row.member.phone,
      planName: row.plan.name,
      endDate: toIsoDate(row.endDate),
    }));
}
