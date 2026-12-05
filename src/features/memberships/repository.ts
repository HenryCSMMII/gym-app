/**
 * CAPA: repository. Único acceso a la base de datos de la feature memberships.
 *
 * Lee también las tablas Member, Plan y Payment (solo los campos que
 * necesita): las features no importan código entre sí, pero un repository sí
 * puede consultar cualquier tabla. Ver docs/adr/0002-feature-memberships.md.
 * Escribe el pago inicial al asignar (es parte de ese caso de uso, ADR 0005).
 */
import { type IsoDate, fromIsoDate, toIsoDate } from "@/lib/dates";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type { PaymentMethod } from "@/lib/payment-methods";

/** Membresía con fechas como "YYYY-MM-DD". */
export type MembershipRecord = {
  id: string;
  planId: string;
  planName: string;
  startDate: IsoDate;
  endDate: IsoDate;
  /** Precio acordado. */
  priceCents: number;
  /** Suma de los pagos no anulados. */
  paidCents: number;
  /** priceCents - paidCents (0 = saldada). */
  balanceCents: number;
};

/** Pagos que cuentan para el saldo (los anulados no). */
const validPayments = {
  where: { voidedAt: null },
  select: { amountCents: true },
} as const;

/** Precio, pagado y saldo a partir de los pagos válidos de una membresía. */
function withBalance<T extends { priceCents: number }>(
  row: T & { payments: { amountCents: number }[] },
): Omit<T, "payments"> & { paidCents: number; balanceCents: number } {
  const { payments, ...rest } = row;
  const paidCents = payments.reduce((sum, p) => sum + p.amountCents, 0);
  return { ...rest, paidCents, balanceCents: row.priceCents - paidCents };
}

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
      priceCents: true,
      plan: { select: { name: true } },
      payments: validPayments,
    },
    orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
  });
  return rows.map(({ plan, startDate, endDate, ...row }) => ({
    ...withBalance(row),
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

/**
 * Crea la membresía y, si hay, su pago inicial, en una sola operación
 * (escritura anidada de Prisma: o se guardan ambos o ninguno).
 */
export async function insertMembership({
  initialPayment,
  ...data
}: {
  memberId: string;
  planId: string;
  startDate: IsoDate;
  endDate: IsoDate;
  priceCents: number;
  initialPayment?: {
    amountCents: number;
    method: PaymentMethod;
    recordedById: string;
  };
}): Promise<void> {
  await db.membership.create({
    data: {
      ...data,
      startDate: fromIsoDate(data.startDate),
      endDate: fromIsoDate(data.endDate),
      ...(initialPayment ? { payments: { create: initialPayment } } : {}),
    },
  });
}

// ── Lista global (/memberships) ────────────────────────────────────────────

/** Fila de la lista global de membresías. */
export type MembershipListRow = MembershipRecord & {
  memberId: string;
  memberName: string;
};

export type MembershipListView =
  "all" | "active" | "upcoming" | "expired" | "balance";
export type MembershipListSort = "member" | "plan" | "start" | "end" | "price";

/** Filtros de la lista (todos opcionales y combinables). */
export type MembershipListFilters = {
  /** Búsqueda por miembro: cada palabra en el nombre, apellido o email. */
  memberText: string;
  planIds: string[];
  startFrom?: IsoDate;
  startTo?: IsoDate;
  endFrom?: IsoDate;
  endTo?: IsoDate;
  minPriceCents?: number;
  maxPriceCents?: number;
};

/**
 * Ids de las membresías con saldo pendiente (precio > pagos no anulados).
 * Prisma no filtra por la suma de una relación: se calcula en SQL.
 */
async function findIdsWithBalance(): Promise<string[]> {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT m."id"
    FROM "Membership" m
    LEFT JOIN "Payment" p
      ON p."membershipId" = m."id" AND p."voidedAt" IS NULL
    GROUP BY m."id", m."priceCents"
    HAVING m."priceCents" > COALESCE(SUM(p."amountCents"), 0)
  `;
  return rows.map((row) => row.id);
}

/** Condición de cada vista, relativa a "hoy". */
async function viewWhere(
  view: MembershipListView,
  today: IsoDate,
): Promise<Prisma.MembershipWhereInput> {
  const day = fromIsoDate(today);
  switch (view) {
    case "balance":
      return { id: { in: await findIdsWithBalance() } };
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
    filters.minPriceCents !== undefined ||
    filters.maxPriceCents !== undefined
  ) {
    where.push({
      priceCents: {
        ...(filters.minPriceCents !== undefined
          ? { gte: filters.minPriceCents }
          : {}),
        ...(filters.maxPriceCents !== undefined
          ? { lte: filters.maxPriceCents }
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
  // Las más antiguas primero (las deudas más viejas).
  balance: [{ startDate: "asc" }],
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
    case "price":
      return [{ priceCents: dir }, { startDate: "desc" }];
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
  const where = {
    AND: [await viewWhere(view, today), ...filtersWhere(filters)],
  };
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
        priceCents: true,
        plan: { select: { name: true } },
        member: { select: { firstName: true, lastName: true } },
        payments: validPayments,
      },
      orderBy,
      skip,
      take,
    }),
    db.membership.count({ where }),
  ]);

  return {
    rows: rows.map(({ plan, member, startDate, endDate, ...row }) => ({
      ...withBalance(row),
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
  const views = ["all", "active", "upcoming", "expired", "balance"] as const;
  const counts = await Promise.all(
    views.map(async (view) =>
      db.membership.count({
        where: {
          AND: [await viewWhere(view, today), ...filtersWhere(filters)],
        },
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

/** Suma de lo cobrado (pagos no anulados) con fecha de pago en [from, to). */
export async function sumPaymentsReceivedBetween(
  from: Date,
  to: Date,
): Promise<number> {
  const result = await db.payment.aggregate({
    where: { paidAt: { gte: from, lt: to }, voidedAt: null },
    _sum: { amountCents: true },
  });
  return result._sum.amountCents ?? 0;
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
