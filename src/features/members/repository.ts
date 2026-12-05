/**
 * CAPA: repository. Único acceso a la base de datos de la feature members.
 * Sin reglas de negocio: solo lee y escribe.
 */
import type { Prisma } from "@/generated/prisma/client";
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

/** Membresía vista desde la ficha del miembro. */
export type MemberMembership = {
  id: string;
  planName: string;
  startDate: Date;
  endDate: Date;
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

/** Membresías del miembro, de la más reciente a la más antigua. */
export async function findMembershipsByMemberId(
  memberId: string,
): Promise<MemberMembership[]> {
  const rows = await db.membership.findMany({
    where: { memberId },
    select: {
      id: true,
      startDate: true,
      endDate: true,
      plan: { select: { name: true } },
    },
    orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
  });
  return rows.map(({ plan, ...row }) => ({ ...row, planName: plan.name }));
}

export async function insertMember(data: MemberInput): Promise<Member> {
  return toMember(await db.member.create({ data, select: memberSelect }));
}

export async function updateMemberById(
  id: string,
  data: MemberInput,
): Promise<Member> {
  return toMember(
    await db.member.update({ where: { id }, data, select: memberSelect }),
  );
}

export async function updateMemberStatus(
  id: string,
  status: MemberStatus,
): Promise<Member> {
  return toMember(
    await db.member.update({
      where: { id },
      data: { status },
      select: memberSelect,
    }),
  );
}

export async function deleteMemberById(id: string): Promise<void> {
  await db.member.delete({ where: { id } });
}
