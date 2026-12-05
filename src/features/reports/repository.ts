/**
 * CAPA: repository. Consultas de reportes y exportaciones. Solo lee.
 *
 * Lee varias tablas (Member, Membership, Plan, Payment, CheckIn, User): un
 * reporte cruza datos de varias features, pero no importa su código (regla 2,
 * docs/adr/0002-feature-memberships.md). Los rangos son instantes [from, to).
 */
import { type IsoDate, toIsoDate } from "@/lib/dates";
import { db } from "@/lib/db";
import type { PaymentMethod } from "@/lib/payment-methods";

type Range = { from: Date; to: Date };

const inRange = ({ from, to }: Range) => ({ gte: from, lt: to });

/** Cobrado (pagos no anulados) por método de pago. */
export async function sumPaymentsByMethod(
  range: Range,
): Promise<{ method: PaymentMethod; totalCents: number; count: number }[]> {
  const groups = await db.payment.groupBy({
    by: ["method"],
    where: { paidAt: inRange(range), voidedAt: null },
    _sum: { amountCents: true },
    _count: { _all: true },
  });
  return groups.map((group) => ({
    method: group.method,
    totalCents: group._sum.amountCents ?? 0,
    count: group._count._all,
  }));
}

/** Pagos anulados cuyo pago original cae en el rango. */
export function countVoidedPayments(range: Range): Promise<number> {
  return db.payment.count({
    where: { paidAt: inRange(range), NOT: { voidedAt: null } },
  });
}

export function countMembersJoined(range: Range): Promise<number> {
  return db.member.count({ where: { createdAt: inRange(range) } });
}

/**
 * Membresías vendidas en el rango y cuántas fueron renovaciones (el miembro
 * ya tenía una membresía anterior).
 */
export async function countMembershipsSold(
  range: Range,
): Promise<{ sold: number; renewals: number }> {
  const [row] = await db.$queryRaw<{ sold: bigint; renewals: bigint }[]>`
    SELECT
      COUNT(*) AS sold,
      COUNT(*) FILTER (WHERE EXISTS (
        SELECT 1 FROM "Membership" prev
        WHERE prev."memberId" = m."memberId" AND prev."startDate" < m."startDate"
      )) AS renewals
    FROM "Membership" m
    WHERE m."createdAt" >= ${range.from} AND m."createdAt" < ${range.to}
  `;
  return { sold: Number(row.sold), renewals: Number(row.renewals) };
}

/** Instantes de las entradas del rango (el service los agrupa por día). */
export async function findCheckInTimes(range: Range): Promise<Date[]> {
  const rows = await db.checkIn.findMany({
    where: { checkedInAt: inRange(range) },
    select: { checkedInAt: true },
  });
  return rows.map((row) => row.checkedInAt);
}

/** Membresía con saldo pendiente (de cualquier fecha). */
export type OutstandingBalance = {
  membershipId: string;
  memberId: string;
  memberName: string;
  planName: string;
  startDate: IsoDate;
  priceCents: number;
  paidCents: number;
  balanceCents: number;
};

export async function findOutstandingBalances(): Promise<OutstandingBalance[]> {
  const rows = await db.$queryRaw<
    {
      membershipId: string;
      memberId: string;
      firstName: string;
      lastName: string;
      planName: string;
      startDate: Date;
      priceCents: number;
      paidCents: bigint;
    }[]
  >`
    SELECT
      m."id" AS "membershipId",
      m."memberId",
      mem."firstName",
      mem."lastName",
      p."name" AS "planName",
      m."startDate",
      m."priceCents",
      COALESCE(SUM(pay."amountCents") FILTER (WHERE pay."voidedAt" IS NULL), 0) AS "paidCents"
    FROM "Membership" m
    JOIN "Member" mem ON mem."id" = m."memberId"
    JOIN "Plan" p ON p."id" = m."planId"
    LEFT JOIN "Payment" pay ON pay."membershipId" = m."id"
    GROUP BY m."id", mem."id", p."id"
    HAVING m."priceCents" > COALESCE(SUM(pay."amountCents") FILTER (WHERE pay."voidedAt" IS NULL), 0)
    ORDER BY m."startDate" ASC, m."id" ASC
  `;
  return rows.map((row) => {
    const paidCents = Number(row.paidCents);
    return {
      membershipId: row.membershipId,
      memberId: row.memberId,
      memberName: `${row.firstName} ${row.lastName}`,
      planName: row.planName,
      startDate: toIsoDate(row.startDate),
      priceCents: row.priceCents,
      paidCents,
      balanceCents: row.priceCents - paidCents,
    };
  });
}

// ── Exportaciones (filas completas para CSV) ───────────────────────────────

export function findMembersForExport() {
  return db.member.findMany({
    select: {
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      status: true,
      createdAt: true,
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });
}

export function findMembershipsForExport(range?: Range) {
  return db.membership.findMany({
    where: range ? { createdAt: inRange(range) } : undefined,
    select: {
      startDate: true,
      endDate: true,
      priceCents: true,
      createdAt: true,
      plan: { select: { name: true } },
      member: { select: { firstName: true, lastName: true, email: true } },
      payments: {
        where: { voidedAt: null },
        select: { amountCents: true },
      },
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
}

export function findPaymentsForExport(range?: Range) {
  return db.payment.findMany({
    where: range ? { paidAt: inRange(range) } : undefined,
    select: {
      receiptNumber: true,
      paidAt: true,
      amountCents: true,
      method: true,
      note: true,
      voidedAt: true,
      voidReason: true,
      recordedBy: { select: { name: true } },
      membership: {
        select: {
          plan: { select: { name: true } },
          member: { select: { firstName: true, lastName: true, email: true } },
        },
      },
    },
    orderBy: { receiptNumber: "asc" },
  });
}

export function findCheckInsForExport(range?: Range) {
  return db.checkIn.findMany({
    where: range ? { checkedInAt: inRange(range) } : undefined,
    select: {
      checkedInAt: true,
      recordedBy: { select: { name: true } },
      member: { select: { firstName: true, lastName: true, email: true } },
    },
    orderBy: { checkedInAt: "asc" },
  });
}
