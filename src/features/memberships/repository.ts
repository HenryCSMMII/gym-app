/**
 * CAPA: repository. Único acceso a la base de datos de la feature memberships.
 *
 * Lee también las tablas Member, Plan y Payment (solo los campos que
 * necesita): las features no importan código entre sí, pero un repository sí
 * puede consultar cualquier tabla. Ver docs/adr/0002-feature-memberships.md.
 * Escribe el pago al asignar y lo anula al cancelar (son parte de esos casos
 * de uso; ver docs/adr/0006-pago-unico-por-adelantado.md).
 */
import { type IsoDate, fromIsoDate, toIsoDate } from "@/lib/dates";
import type { Prisma } from "@/generated/prisma/client";
import { auditLogData } from "@/lib/audit";
import { db } from "@/lib/db";
import type { PaymentMethod } from "@/lib/payment-methods";

/** Membresía con fechas como "YYYY-MM-DD" (incluye las canceladas). */
export type MembershipRecord = {
  id: string;
  planId: string;
  planName: string;
  startDate: IsoDate;
  endDate: IsoDate;
  /** Precio (pagado completo al asignar). */
  priceCents: number;
  /** Método con que se pagó (null si el precio fue 0). */
  paymentMethod: PaymentMethod | null;
  cancelled: boolean;
  cancelReason: string | null;
};

/** Campos comunes para armar un MembershipRecord. */
const recordSelect = {
  id: true,
  planId: true,
  startDate: true,
  endDate: true,
  priceCents: true,
  cancelledAt: true,
  cancelReason: true,
  plan: { select: { name: true } },
  payment: { select: { method: true } },
} as const;

function toRecord(row: {
  id: string;
  planId: string;
  startDate: Date;
  endDate: Date;
  priceCents: number;
  cancelledAt: Date | null;
  cancelReason: string | null;
  plan: { name: string };
  payment: { method: PaymentMethod } | null;
}): MembershipRecord {
  return {
    id: row.id,
    planId: row.planId,
    planName: row.plan.name,
    startDate: toIsoDate(row.startDate),
    endDate: toIsoDate(row.endDate),
    priceCents: row.priceCents,
    paymentMethod: row.payment?.method ?? null,
    cancelled: row.cancelledAt !== null,
    cancelReason: row.cancelReason,
  };
}

/** Solo las membresías no canceladas (las que cuentan). */
const notCancelled = { cancelledAt: null };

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

/** De la más reciente a la más antigua (incluye las canceladas). */
export async function findMembershipsByMemberId(
  memberId: string,
): Promise<MembershipRecord[]> {
  const rows = await db.membership.findMany({
    where: { memberId },
    select: recordSelect,
    orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
  });
  return rows.map(toRecord);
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

/** ¿Alguna membresía (no cancelada) del miembro se solapa con [startDate, endDate]? */
export async function hasOverlappingMembership(
  memberId: string,
  startDate: IsoDate,
  endDate: IsoDate,
): Promise<boolean> {
  const overlapping = await db.membership.findFirst({
    where: {
      memberId,
      ...notCancelled,
      startDate: { lte: fromIsoDate(endDate) },
      endDate: { gte: fromIsoDate(startDate) },
    },
    select: { id: true },
  });
  return overlapping !== null;
}

/**
 * Crea la membresía y, si hay, su pago, en una sola transacción junto con su
 * registro de auditoría (o se guardan todos o ninguno). Devuelve el id del pago.
 * La auditoría guarda el precio de lista del plan junto al cobrado, para que
 * los descuentos queden a la vista.
 *
 * Dentro de la transacción, una consulta a la vez y sin relaciones anidadas
 * en el select: Prisma las pediría en paralelo sobre la misma conexión, algo
 * que `pg` desaconseja (y dejará de admitir en pg@9).
 */
export async function insertMembership({
  payment,
  actorId,
  ...data
}: {
  memberId: string;
  planId: string;
  startDate: IsoDate;
  endDate: IsoDate;
  priceCents: number;
  payment?: {
    amountCents: number;
    method: PaymentMethod;
    recordedById: string;
  };
  /** Quién asigna (de la sesión), para la auditoría. */
  actorId: string | null;
}): Promise<{ paymentId: string | null }> {
  return db.$transaction(async (tx) => {
    const { id } = await tx.membership.create({
      data: {
        ...data,
        startDate: fromIsoDate(data.startDate),
        endDate: fromIsoDate(data.endDate),
      },
      select: { id: true },
    });
    const created = payment
      ? await tx.payment.create({
          data: { ...payment, membershipId: id },
          select: { id: true, receiptNumber: true },
        })
      : null;
    const member = await tx.member.findUniqueOrThrow({
      where: { id: data.memberId },
      select: { firstName: true, lastName: true },
    });
    const plan = await tx.plan.findUniqueOrThrow({
      where: { id: data.planId },
      select: { name: true, priceCents: true },
    });
    await tx.auditLog.create({
      data: auditLogData({
        actorId,
        action: "membership.assigned",
        entityId: id,
        entityLabel: membershipLabel(plan, member),
        memberId: data.memberId,
        values: {
          plan: plan.name,
          startDate: data.startDate,
          endDate: data.endDate,
          priceCents: data.priceCents,
          listPriceCents: plan.priceCents,
          method: payment?.method ?? null,
          receiptNumber: created?.receiptNumber ?? null,
        },
      }),
    });
    return { paymentId: created?.id ?? null };
  });
}

/** "Monthly · Ana García": nombre legible de una membresía en la auditoría. */
function membershipLabel(
  plan: { name: string },
  member: { firstName: string; lastName: string },
): string {
  return `${plan.name} · ${member.firstName} ${member.lastName}`;
}

/** Lo necesario para cancelar una membresía. */
export async function findMembershipForCancel(membershipId: string): Promise<{
  id: string;
  memberId: string;
  planName: string;
  cancelled: boolean;
} | null> {
  const row = await db.membership.findUnique({
    where: { id: membershipId },
    select: {
      id: true,
      memberId: true,
      cancelledAt: true,
      plan: { select: { name: true } },
    },
  });
  return row
    ? {
        id: row.id,
        memberId: row.memberId,
        planName: row.plan.name,
        cancelled: row.cancelledAt !== null,
      }
    : null;
}

/**
 * Cancela la membresía y anula su pago, junto con su auditoría (transacción).
 * Una consulta a la vez, sin relaciones anidadas (ver insertMembership).
 */
export async function markMembershipCancelled(
  membershipId: string,
  reason: string,
  actorId: string,
): Promise<void> {
  const now = new Date();
  await db.$transaction(async (tx) => {
    const membership = await tx.membership.update({
      where: { id: membershipId },
      data: { cancelledAt: now, cancelReason: reason, cancelledById: actorId },
      select: { memberId: true, planId: true },
    });
    const voided = await tx.payment.updateMany({
      where: { membershipId, voidedAt: null },
      data: {
        voidedAt: now,
        voidReason: reason,
        voidedById: actorId,
      },
    });
    const payment = await tx.payment.findUnique({
      where: { membershipId },
      select: { amountCents: true, receiptNumber: true },
    });
    const member = await tx.member.findUniqueOrThrow({
      where: { id: membership.memberId },
      select: { firstName: true, lastName: true },
    });
    const plan = await tx.plan.findUniqueOrThrow({
      where: { id: membership.planId },
      select: { name: true },
    });
    await tx.auditLog.create({
      data: auditLogData({
        actorId,
        action: "membership.cancelled",
        entityId: membershipId,
        entityLabel: membershipLabel(plan, member),
        memberId: membership.memberId,
        values: {
          reason,
          voidedAmountCents:
            voided.count > 0 ? (payment?.amountCents ?? null) : null,
          receiptNumber: payment?.receiptNumber ?? null,
        },
      }),
    });
  });
}

// ── Lista global (/memberships) ────────────────────────────────────────────

/** Fila de la lista global de membresías. */
export type MembershipListRow = MembershipRecord & {
  memberId: string;
  memberName: string;
};

export type MembershipListView =
  "all" | "active" | "upcoming" | "expired" | "cancelled";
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
 * Condición de cada vista, relativa a "hoy". Las canceladas solo aparecen en
 * "all" y en su propia vista.
 */
function viewWhere(
  view: MembershipListView,
  today: IsoDate,
): Prisma.MembershipWhereInput {
  const day = fromIsoDate(today);
  switch (view) {
    case "cancelled":
      return { NOT: notCancelled };
    case "active": // incluye las que vencen pronto
      return {
        ...notCancelled,
        startDate: { lte: day },
        endDate: { gte: day },
      };
    case "upcoming":
      return { ...notCancelled, startDate: { gt: day } };
    case "expired":
      return { ...notCancelled, endDate: { lt: day } };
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
  // Las canceladas más recientemente, primero.
  cancelled: [{ cancelledAt: "desc" }],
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
        ...recordSelect,
        memberId: true,
        member: { select: { firstName: true, lastName: true } },
      },
      orderBy,
      skip,
      take,
    }),
    db.membership.count({ where }),
  ]);

  return {
    rows: rows.map(({ member, memberId, ...row }) => ({
      ...toRecord(row),
      memberId,
      memberName: `${member.firstName} ${member.lastName}`,
    })),
    total,
  };
}

/** Cuántas membresías hay en cada vista, con los filtros aplicados (pestañas). */
export async function countMembershipsByView(
  filters: MembershipListFilters,
  today: IsoDate,
): Promise<Record<MembershipListView, number>> {
  const views = ["all", "active", "upcoming", "expired", "cancelled"] as const;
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

/** Miembros activos con una membresía (no cancelada) vigente hoy. */
export function countMembersWithActiveMembership(
  today: IsoDate,
): Promise<number> {
  const day = fromIsoDate(today);
  return db.member.count({
    where: {
      status: "ACTIVE",
      memberships: {
        some: {
          ...notCancelled,
          startDate: { lte: day },
          endDate: { gte: day },
        },
      },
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
 * Membresías (no canceladas) que terminan entre `from` y `to` (inclusive) y
 * que son la ÚLTIMA de su miembro (es decir, aún no renovó). Solo miembros
 * activos.
 */
export async function findUnrenewedMembershipsEndingBetween(
  from: IsoDate,
  to: IsoDate,
): Promise<RenewalCandidate[]> {
  const rows = await db.membership.findMany({
    where: {
      ...notCancelled,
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
    where: {
      ...notCancelled,
      memberId: { in: rows.map((row) => row.memberId) },
    },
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
