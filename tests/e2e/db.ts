/**
 * Acceso directo a la base de E2E para preparar datos rápido (sin pasar por
 * la UI). Solo para tests: escribe SQL a mano contra E2E_DATABASE_URL.
 */
import { randomUUID } from "node:crypto";

import { Client } from "pg";

import { getE2EDatabaseUrl } from "./database-url";

/** Id con forma de cuid (empieza por "c"), como los que genera Prisma. */
export function newId(): string {
  return `c${randomUUID().replaceAll("-", "")}`;
}

async function withDb<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: getE2EDatabaseUrl() });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

/** Borra los usuarios (y en cascada sus sesiones y credenciales). */
export function resetUsers(): Promise<void> {
  return withDb(async (client) => {
    await client.query('TRUNCATE TABLE "User" CASCADE');
  });
}

/**
 * Vacía las tablas del gimnasio. Los usuarios se conservan: los crea una sola
 * vez el global setup y los tests reutilizan su sesión.
 */
export function resetDatabase(): Promise<void> {
  return withDb(async (client) => {
    await client.query(
      'TRUNCATE TABLE "Membership", "Member", "Plan" RESTART IDENTITY CASCADE',
    );
  });
}

export function insertMember(member: {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  status?: "ACTIVE" | "INACTIVE";
  createdAt?: Date;
}): Promise<string> {
  const id = newId();
  return withDb(async (client) => {
    await client.query(
      `INSERT INTO "Member" (id, "firstName", "lastName", email, phone, status, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, now())`,
      [
        id,
        member.firstName,
        member.lastName,
        member.email,
        member.phone ?? null,
        member.status ?? "ACTIVE",
        member.createdAt ?? new Date(),
      ],
    );
    return id;
  });
}

export function insertPlan(plan: {
  name: string;
  priceCents: number;
  durationDays: number;
  isActive?: boolean;
}): Promise<string> {
  const id = newId();
  return withDb(async (client) => {
    await client.query(
      `INSERT INTO "Plan" (id, name, "priceCents", "durationDays", "isActive", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, now())`,
      [
        id,
        plan.name,
        plan.priceCents,
        plan.durationDays,
        plan.isActive ?? true,
      ],
    );
    return id;
  });
}

export function insertMembership(membership: {
  memberId: string;
  planId: string;
  /** "YYYY-MM-DD" */
  startDate: string;
  endDate: string;
  pricePaidCents: number;
  /** Fecha de venta (por defecto, ahora). */
  createdAt?: Date;
}): Promise<string> {
  const id = newId();
  return withDb(async (client) => {
    await client.query(
      `INSERT INTO "Membership" (id, "memberId", "planId", "startDate", "endDate", "pricePaidCents", "createdAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        id,
        membership.memberId,
        membership.planId,
        membership.startDate,
        membership.endDate,
        membership.pricePaidCents,
        membership.createdAt ?? new Date(),
      ],
    );
    return id;
  });
}
