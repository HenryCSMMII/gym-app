// Configuración de la CLI de Prisma 7 (reemplaza la config que antes iba en
// schema.prisma y en la clave "prisma" de package.json).
// Prisma 7 no carga .env por sí solo: lo hacemos con dotenv.
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
