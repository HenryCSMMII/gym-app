/**
 * Prepara la base de datos de E2E antes de correr los tests:
 * 1. Aplica las migraciones a E2E_DATABASE_URL (Prisma crea la base si no existe).
 * 2. Vacía todas las tablas, para que cada corrida empiece desde cero.
 *
 * Los E2E usan una base separada (gym_test) para no tocar los datos de desarrollo.
 */
import { execSync } from "node:child_process";

import { Client } from "pg";

import { getE2EDatabaseUrl } from "./database-url";

export default async function globalSetup() {
  const databaseUrl = getE2EDatabaseUrl();

  execSync("pnpm prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "ignore",
  });

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(
      'TRUNCATE TABLE "Membership", "Member", "Plan" RESTART IDENTITY CASCADE',
    );
  } finally {
    await client.end();
  }
}
