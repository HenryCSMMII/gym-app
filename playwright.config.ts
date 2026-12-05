import { defineConfig, devices } from "@playwright/test";

import { getE2EDatabaseUrl } from "./tests/e2e/database-url";

// Puerto propio para E2E, para no chocar con otros servidores en el 3000.
const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  // Migra y vacía la base de E2E (gym_test) antes de empezar.
  globalSetup: "./tests/e2e/global-setup.ts",
  // Todos los tests comparten una sola base de datos: se ejecutan de a uno
  // para que no se pisen los datos entre archivos.
  fullyParallel: false,
  workers: 1,
  // En CI falla si alguien dejó un test.only por error.
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    // Guarda una traza (pasos, red, DOM) solo cuando un test falla y se reintenta.
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Playwright levanta su propia instancia de la app conectada a la base de
  // E2E. No reutiliza un servidor ya levantado: podría estar usando la base de
  // desarrollo. Requiere Postgres corriendo: pnpm db:up.
  webServer: {
    command: `pnpm dev --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
    // Las variables del proceso tienen prioridad sobre .env en Next.js.
    env: { DATABASE_URL: getE2EDatabaseUrl() },
  },
});
