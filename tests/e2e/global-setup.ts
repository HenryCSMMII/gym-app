/**
 * Prepara la base de datos de E2E antes de correr los tests:
 * 1. Aplica las migraciones a E2E_DATABASE_URL (Prisma crea la base si no existe).
 * 2. Vacía todas las tablas, para que cada corrida empiece desde cero.
 *
 * Los E2E usan una base separada (gym_test) para no tocar los datos de desarrollo.
 * Además, cada archivo de tests la vacía en su beforeAll (ver db.ts).
 */
import { execSync } from "node:child_process";

import { getE2EDatabaseUrl } from "./database-url";
import { resetDatabase } from "./db";

export default async function globalSetup() {
  execSync("pnpm prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: getE2EDatabaseUrl() },
    stdio: "ignore",
  });
  await resetDatabase();
}
