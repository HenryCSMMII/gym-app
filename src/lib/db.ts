import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";
import { env } from "@/lib/env";

/**
 * Cliente Prisma singleton.
 *
 * En desarrollo, el hot reload de Next.js re-ejecuta los módulos en cada
 * cambio; sin este patrón se crearía un PrismaClient (y un pool de conexiones)
 * nuevo cada vez, hasta agotar las conexiones de Postgres. Guardamos la
 * instancia en `globalThis`, que sobrevive a las recargas.
 *
 * Prisma 7 se conecta mediante un "driver adapter" (aquí, `pg`).
 *
 * Regla de arquitectura: solo los `repository.ts` de cada feature importan `db`.
 */
function createPrismaClient() {
  const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
  return new PrismaClient({
    adapter,
    log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

const globalForPrisma = globalThis as unknown as {
  prisma?: ReturnType<typeof createPrismaClient>;
};

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
