/**
 * CAPA: repository. Único acceso a la base de datos de la feature plans.
 * Sin reglas de negocio: solo lee y escribe.
 */
import type { Prisma } from "@/generated/prisma/client";
import { auditLogData, diffChanges, hasChanges } from "@/lib/audit";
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

// ── Escrituras: cada una registra su auditoría en la misma transacción ─────

/** Campos del plan que se registran en la auditoría. */
const auditedSelect = {
  name: true,
  priceCents: true,
  durationDays: true,
} satisfies Prisma.PlanSelect;

export async function insertPlan(
  data: PlanInput,
  actorId: string | null,
): Promise<Plan> {
  return db.$transaction(async (tx) => {
    const row = await tx.plan.create({ data, select: planSelect });
    await tx.auditLog.create({
      data: auditLogData({
        actorId,
        action: "plan.created",
        entityId: row.id,
        entityLabel: row.name,
        values: { ...data },
      }),
    });
    return toPlan(row);
  });
}

export async function updatePlanById(
  id: string,
  data: PlanInput,
  actorId: string | null,
): Promise<Plan> {
  return db.$transaction(async (tx) => {
    const before = await tx.plan.findUniqueOrThrow({
      where: { id },
      select: auditedSelect,
    });
    const row = await tx.plan.update({
      where: { id },
      data,
      select: planSelect,
    });
    const changes = diffChanges(before, { ...data });
    // Guardar sin cambios no deja registro.
    if (hasChanges(changes)) {
      await tx.auditLog.create({
        data: auditLogData({
          actorId,
          action: "plan.updated",
          entityId: id,
          entityLabel: row.name,
          changes,
        }),
      });
    }
    return toPlan(row);
  });
}

export async function updatePlanActive(
  id: string,
  isActive: boolean,
  actorId: string | null,
): Promise<Plan> {
  return db.$transaction(async (tx) => {
    const before = await tx.plan.findUniqueOrThrow({
      where: { id },
      select: { isActive: true },
    });
    const row = await tx.plan.update({
      where: { id },
      data: { isActive },
      select: planSelect,
    });
    if (before.isActive !== isActive) {
      await tx.auditLog.create({
        data: auditLogData({
          actorId,
          action: isActive ? "plan.activated" : "plan.deactivated",
          entityId: id,
          entityLabel: row.name,
        }),
      });
    }
    return toPlan(row);
  });
}

/** Borra el plan. La auditoría conserva sus datos. */
export async function deletePlanById(
  id: string,
  actorId: string | null,
): Promise<void> {
  await db.$transaction(async (tx) => {
    const row = await tx.plan.delete({ where: { id }, select: auditedSelect });
    await tx.auditLog.create({
      data: auditLogData({
        actorId,
        action: "plan.deleted",
        entityId: id,
        entityLabel: row.name,
        values: row,
      }),
    });
  });
}
