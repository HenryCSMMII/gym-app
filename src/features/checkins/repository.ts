/**
 * CAPA: repository. Único acceso a la base de datos de la feature checkins.
 * Sin reglas de negocio: solo lee y escribe.
 *
 * Lee también Member, Membership, Plan y User. "Vigente hoy" se consulta aquí
 * mismo (startDate ≤ hoy ≤ endDate), sin importar la feature memberships.
 */
import { fromIsoDate, type IsoDate, toIsoDate } from "@/lib/dates";
import { auditLogData } from "@/lib/audit";
import { db } from "@/lib/db";

/**
 * Membresía vigente en `today` (si hay varias, la que termina más tarde).
 * Las canceladas no cuentan.
 */
function currentMembershipSelect(today: IsoDate) {
  const day = fromIsoDate(today);
  return {
    where: {
      cancelledAt: null,
      startDate: { lte: day },
      endDate: { gte: day },
    },
    select: { endDate: true, plan: { select: { name: true } } },
    orderBy: { endDate: "desc" },
    take: 1,
  } as const;
}

/** Primera entrada del día (desde `dayStart`). */
function todaysCheckInSelect(dayStart: Date) {
  return {
    where: { checkedInAt: { gte: dayStart } },
    select: { checkedInAt: true },
    orderBy: { checkedInAt: "asc" },
    take: 1,
  } as const;
}

/** Lo que recepción necesita saber de un miembro para dejarlo entrar. */
export type MemberAtDesk = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  currentMembership: { planName: string; endDate: IsoDate } | null;
  checkedInTodayAt: Date | null;
};

type MemberAtDeskRow = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  status: "ACTIVE" | "INACTIVE";
  memberships: { endDate: Date; plan: { name: string } }[];
  checkIns: { checkedInAt: Date }[];
};

function toMemberAtDesk(row: MemberAtDeskRow): MemberAtDesk {
  const membership = row.memberships[0];
  return {
    id: row.id,
    name: `${row.firstName} ${row.lastName}`,
    email: row.email,
    isActive: row.status === "ACTIVE",
    currentMembership: membership
      ? {
          planName: membership.plan.name,
          endDate: toIsoDate(membership.endDate),
        }
      : null,
    checkedInTodayAt: row.checkIns[0]?.checkedInAt ?? null,
  };
}

function memberAtDeskSelect(today: IsoDate, dayStart: Date) {
  return {
    id: true,
    firstName: true,
    lastName: true,
    email: true,
    status: true,
    memberships: currentMembershipSelect(today),
    checkIns: todaysCheckInSelect(dayStart),
  } as const;
}

/** Búsqueda por nombre o email (cada palabra), activos primero, máx. 10. */
export async function searchMembersAtDesk(
  text: string,
  today: IsoDate,
  dayStart: Date,
): Promise<MemberAtDesk[]> {
  const terms = text.split(/\s+/).filter(Boolean);
  const rows = await db.member.findMany({
    where: {
      AND: terms.map((term) => ({
        OR: [
          { firstName: { contains: term, mode: "insensitive" as const } },
          { lastName: { contains: term, mode: "insensitive" as const } },
          { email: { contains: term, mode: "insensitive" as const } },
        ],
      })),
    },
    select: memberAtDeskSelect(today, dayStart),
    orderBy: [{ status: "asc" }, { firstName: "asc" }, { lastName: "asc" }],
    take: 10,
  });
  return rows.map(toMemberAtDesk);
}

export async function findMemberAtDesk(
  memberId: string,
  today: IsoDate,
  dayStart: Date,
): Promise<MemberAtDesk | null> {
  const row = await db.member.findUnique({
    where: { id: memberId },
    select: memberAtDeskSelect(today, dayStart),
  });
  return row ? toMemberAtDesk(row) : null;
}

/** Registra la entrada, junto con su auditoría (transacción). */
export async function insertCheckIn(
  memberId: string,
  recordedById: string,
): Promise<{ checkedInAt: Date }> {
  return db.$transaction(async (tx) => {
    // Una consulta a la vez, sin relaciones anidadas en el select: Prisma
    // las pediría en paralelo sobre la conexión de la transacción.
    const checkIn = await tx.checkIn.create({
      data: { memberId, recordedById },
      select: { id: true, checkedInAt: true },
    });
    const member = await tx.member.findUniqueOrThrow({
      where: { id: memberId },
      select: { firstName: true, lastName: true },
    });
    await tx.auditLog.create({
      data: auditLogData({
        actorId: recordedById,
        action: "checkin.recorded",
        entityId: checkIn.id,
        entityLabel: `${member.firstName} ${member.lastName}`,
        memberId,
      }),
    });
    return { checkedInAt: checkIn.checkedInAt };
  });
}

/** Una entrada con quién entró y quién la registró. */
export type CheckInRow = {
  id: string;
  memberId: string;
  memberName: string;
  checkedInAt: Date;
  recordedByName: string | null;
};

/** Entradas en [from, to), de la más reciente a la más antigua. */
export async function findCheckInsBetween(
  from: Date,
  to: Date,
): Promise<CheckInRow[]> {
  const rows = await db.checkIn.findMany({
    where: { checkedInAt: { gte: from, lt: to } },
    select: {
      id: true,
      memberId: true,
      checkedInAt: true,
      member: { select: { firstName: true, lastName: true } },
      recordedBy: { select: { name: true } },
    },
    orderBy: { checkedInAt: "desc" },
  });
  return rows.map(({ member, recordedBy, ...row }) => ({
    ...row,
    memberName: `${member.firstName} ${member.lastName}`,
    recordedByName: recordedBy?.name ?? null,
  }));
}

export function countCheckInsBetween(from: Date, to: Date): Promise<number> {
  return db.checkIn.count({ where: { checkedInAt: { gte: from, lt: to } } });
}

/** Últimas entradas de un miembro y cuántas lleva desde `since`. */
export async function findMemberVisits(
  memberId: string,
  since: Date,
  take: number,
): Promise<{ recent: Date[]; countSince: number }> {
  const [recent, countSince] = await Promise.all([
    db.checkIn.findMany({
      where: { memberId },
      select: { checkedInAt: true },
      orderBy: { checkedInAt: "desc" },
      take,
    }),
    db.checkIn.count({ where: { memberId, checkedInAt: { gte: since } } }),
  ]);
  return { recent: recent.map((row) => row.checkedInAt), countSince };
}
