/**
 * CAPA: repository. Único acceso a la base de datos de la feature plans.
 * Sin reglas de negocio: solo lee y escribe.
 */
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

import type { PlanInput } from "./schemas";

const planSelect = {
  id: true,
  name: true,
  priceCents: true,
  durationDays: true,
  isActive: true,
  _count: { select: { memberships: true } },
} satisfies Prisma.PlanSelect;

type PlanRow = Prisma.PlanGetPayload<{ select: typeof planSelect }>;

/** Plan tal como lo usa el resto de la app. */
export type Plan = {
  id: string;
  name: string;
  priceCents: number;
  durationDays: number;
  isActive: boolean;
  membershipCount: number;
};

function toPlan({ _count, ...row }: PlanRow): Plan {
  return { ...row, membershipCount: _count.memberships };
}

/** Activos primero, luego por precio. */
export async function findAllPlans(): Promise<Plan[]> {
  const rows = await db.plan.findMany({
    select: planSelect,
    orderBy: [{ isActive: "desc" }, { priceCents: "asc" }, { name: "asc" }],
  });
  return rows.map(toPlan);
}

export async function findPlanById(id: string): Promise<Plan | null> {
  const row = await db.plan.findUnique({ where: { id }, select: planSelect });
  return row ? toPlan(row) : null;
}

/** Busca por nombre sin distinguir mayúsculas, opcionalmente excluyendo un id. */
export async function findPlanByName(
  name: string,
  excludeId?: string,
): Promise<Plan | null> {
  const row = await db.plan.findFirst({
    where: {
      name: { equals: name, mode: "insensitive" },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: planSelect,
  });
  return row ? toPlan(row) : null;
}

export async function insertPlan(data: PlanInput): Promise<Plan> {
  return toPlan(await db.plan.create({ data, select: planSelect }));
}

export async function updatePlanById(
  id: string,
  data: PlanInput,
): Promise<Plan> {
  return toPlan(
    await db.plan.update({ where: { id }, data, select: planSelect }),
  );
}

export async function updatePlanActive(
  id: string,
  isActive: boolean,
): Promise<Plan> {
  return toPlan(
    await db.plan.update({
      where: { id },
      data: { isActive },
      select: planSelect,
    }),
  );
}

export async function deletePlanById(id: string): Promise<void> {
  await db.plan.delete({ where: { id } });
}
