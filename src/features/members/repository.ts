/**
 * CAPA: repository. Único acceso a la base de datos de la feature members.
 * Sin reglas de negocio: solo lee y escribe.
 */
import type { Prisma } from "@/generated/prisma/client";
import { auditLogData, diffChanges, hasChanges } from "@/lib/audit";
import { db } from "@/lib/db";

import type { MemberInput } from "./schemas";

export type MemberStatus = "ACTIVE" | "INACTIVE";

const memberSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  status: true,
  createdAt: true,
  _count: { select: { memberships: true } },
} satisfies Prisma.MemberSelect;

type MemberRow = Prisma.MemberGetPayload<{ select: typeof memberSelect }>;

/** Miembro tal como lo usa el resto de la app. */
export type Member = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  status: MemberStatus;
  createdAt: Date;
  membershipCount: number;
};

function toMember({ _count, ...row }: MemberRow): Member {
  return { ...row, membershipCount: _count.memberships };
}

export type MemberSearch = {
  /** Texto libre: cada palabra debe aparecer en el nombre, apellido o email. */
  text: string;
  status: MemberStatus | null;
  skip: number;
  take: number;
};

export async function findMembers({
  text,
  status,
  skip,
  take,
}: MemberSearch): Promise<{ members: Member[]; total: number }> {
  const terms = text.split(/\s+/).filter(Boolean);
  const where: Prisma.MemberWhereInput = {
    ...(status ? { status } : {}),
    AND: terms.map((term) => ({
      OR: [
        { firstName: { contains: term, mode: "insensitive" } },
        { lastName: { contains: term, mode: "insensitive" } },
        { email: { contains: term, mode: "insensitive" } },
      ],
    })),
  };

  // Dos consultas en paralelo. No usamos db.$transaction([...]): Prisma genera
  // un id aleatorio por transacción y Next (Cache Components) lo rechaza
  // durante el prerender. Para una lista, la atomicidad no es necesaria.
  const [rows, total] = await Promise.all([
    db.member.findMany({
      where,
      select: memberSelect,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }],
      skip,
      take,
    }),
    db.member.count({ where }),
  ]);
  return { members: rows.map(toMember), total };
}

export async function findMemberById(id: string): Promise<Member | null> {
  const row = await db.member.findUnique({
    where: { id },
    select: memberSelect,
  });
  return row ? toMember(row) : null;
}

export async function findMemberByEmail(
  email: string,
  excludeId?: string,
): Promise<Member | null> {
  const row = await db.member.findFirst({
    where: { email, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: memberSelect,
  });
  return row ? toMember(row) : null;
}

// ── Escrituras: cada una registra su auditoría en la misma transacción ─────

/** Campos del miembro que se registran en la auditoría. */
const auditedSelect = {
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
} satisfies Prisma.MemberSelect;

const fullName = (m: { firstName: string; lastName: string }) =>
  `${m.firstName} ${m.lastName}`;

export async function insertMember(
  data: MemberInput,
  actorId: string | null,
): Promise<Member> {
  return db.$transaction(async (tx) => {
    const row = await tx.member.create({ data, select: memberSelect });
    await tx.auditLog.create({
      data: auditLogData({
        actorId,
        action: "member.created",
        entityId: row.id,
        entityLabel: fullName(row),
        memberId: row.id,
        values: { ...data },
      }),
    });
    return toMember(row);
  });
}

export async function updateMemberById(
  id: string,
  data: MemberInput,
  actorId: string | null,
): Promise<Member> {
  return db.$transaction(async (tx) => {
    const before = await tx.member.findUniqueOrThrow({
      where: { id },
      select: auditedSelect,
    });
    const row = await tx.member.update({
      where: { id },
      data,
      select: memberSelect,
    });
    const changes = diffChanges(before, { ...data });
    // Guardar sin cambios no deja registro.
    if (hasChanges(changes)) {
      await tx.auditLog.create({
        data: auditLogData({
          actorId,
          action: "member.updated",
          entityId: id,
          entityLabel: fullName(row),
          memberId: id,
          changes,
        }),
      });
    }
    return toMember(row);
  });
}

export async function updateMemberStatus(
  id: string,
  status: MemberStatus,
  actorId: string | null,
): Promise<Member> {
  return db.$transaction(async (tx) => {
    const before = await tx.member.findUniqueOrThrow({
      where: { id },
      select: { status: true },
    });
    const row = await tx.member.update({
      where: { id },
      data: { status },
      select: memberSelect,
    });
    if (before.status !== status) {
      await tx.auditLog.create({
        data: auditLogData({
          actorId,
          action:
            status === "ACTIVE" ? "member.reactivated" : "member.deactivated",
          entityId: id,
          entityLabel: fullName(row),
          memberId: id,
        }),
      });
    }
    return toMember(row);
  });
}

/** Borra el miembro. La auditoría conserva sus datos (el registro sobrevive). */
export async function deleteMemberById(
  id: string,
  actorId: string | null,
): Promise<void> {
  await db.$transaction(async (tx) => {
    const row = await tx.member.delete({
      where: { id },
      select: auditedSelect,
    });
    await tx.auditLog.create({
      data: auditLogData({
        actorId,
        action: "member.deleted",
        entityId: id,
        entityLabel: fullName(row),
        memberId: id,
        values: row,
      }),
    });
  });
}

/** Miembros dados de alta en [from, to). */
export function countMembersCreatedBetween(
  from: Date,
  to: Date,
): Promise<number> {
  return db.member.count({ where: { createdAt: { gte: from, lt: to } } });
}
