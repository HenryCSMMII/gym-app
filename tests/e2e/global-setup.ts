/**
 * Prepara la base de datos de E2E antes de correr los tests:
 * 1. Aplica las migraciones a E2E_DATABASE_URL (Prisma crea la base si no existe).
 * 2. Vacía todas las tablas, para que cada corrida empiece desde cero.
 * 3. Crea los usuarios de E2E (owner y staff) con `pnpm user:create`.
 *
 * Los E2E usan una base separada (gym_test) para no tocar los datos de desarrollo.
 * Además, cada archivo de tests la vacía en su beforeAll (ver db.ts).
 */
import { execSync } from "node:child_process";

import { getE2EDatabaseUrl } from "./database-url";
import { resetDatabase, resetUsers } from "./db";
import { E2E_USERS } from "./users";

export default async function globalSetup() {
  execSync("pnpm prisma migrate deploy", {
    // DIRECT_URL también: si existiera en .env, Prisma migraría esa base.
    env: {
      ...process.env,
      DATABASE_URL: getE2EDatabaseUrl(),
      DIRECT_URL: getE2EDatabaseUrl(),
    },
    stdio: "ignore",
  });
  await resetDatabase();
  await resetUsers();

  for (const [role, user] of Object.entries(E2E_USERS)) {
    execSync(
      `pnpm -s user:create --email ${user.email} --name "${user.name}" --role ${role}`,
      {
        env: {
          ...process.env,
          DATABASE_URL: getE2EDatabaseUrl(),
          USER_PASSWORD: user.password,
        },
        stdio: "ignore",
      },
    );
  }
}
