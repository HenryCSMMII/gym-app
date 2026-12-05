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
      'TRUNCATE TABLE "CheckIn", "Payment", "Membership", "Member", "Plan" RESTART IDENTITY CASCADE',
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

/**
 * Membresía + su pago inicial (por defecto, el precio completo, en efectivo,
 * en la fecha de venta). `paidCents: 0` la deja sin pagar (todo es saldo).
 */
export function insertMembership(membership: {
  memberId: string;
  planId: string;
  /** "YYYY-MM-DD" */
  startDate: string;
  endDate: string;
  priceCents: number;
  /** Cobrado al vender (por defecto, el precio completo). */
  paidCents?: number;
  /** Fecha de venta y de cobro (por defecto, ahora). */
  createdAt?: Date;
}): Promise<string> {
  const id = newId();
  const soldAt = membership.createdAt ?? new Date();
  const paidCents = membership.paidCents ?? membership.priceCents;
  return withDb(async (client) => {
    await client.query(
      `INSERT INTO "Membership" (id, "memberId", "planId", "startDate", "endDate", "priceCents", "createdAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        id,
        membership.memberId,
        membership.planId,
        membership.startDate,
        membership.endDate,
        membership.priceCents,
        soldAt,
      ],
    );
    if (paidCents > 0) {
      await client.query(
        `INSERT INTO "Payment" (id, "membershipId", "amountCents", method, "paidAt", "createdAt")
         VALUES ($1, $2, $3, 'CASH', $4, $4)`,
        [newId(), id, paidCents, soldAt],
      );
    }
    return id;
  });
}

/** Entrada de un miembro (por defecto, ahora). */
export function insertCheckIn(
  memberId: string,
  at = new Date(),
): Promise<string> {
  const id = newId();
  return withDb(async (client) => {
    await client.query(
      `INSERT INTO "CheckIn" (id, "memberId", "checkedInAt") VALUES ($1, $2, $3)`,
      [id, memberId, at],
    );
    return id;
  });
}

/** Pago extra sobre una membresía (por defecto, ahora). */
export function insertPayment(payment: {
  membershipId: string;
  amountCents: number;
  method: "CASH" | "CARD" | "TRANSFER" | "OTHER";
  paidAt?: Date;
}): Promise<string> {
  const id = newId();
  const paidAt = payment.paidAt ?? new Date();
  return withDb(async (client) => {
    await client.query(
      `INSERT INTO "Payment" (id, "membershipId", "amountCents", method, "paidAt", "createdAt")
       VALUES ($1, $2, $3, $4, $5, $5)`,
      [id, payment.membershipId, payment.amountCents, payment.method, paidAt],
    );
    return id;
  });
}
