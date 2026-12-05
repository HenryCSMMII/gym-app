import { defineConfig, devices } from "@playwright/test";

import { getE2EDatabaseUrl } from "./tests/e2e/database-url";
import { E2E_USERS } from "./tests/e2e/users";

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
  projects: [
    // 1. Inicia sesión con cada usuario y guarda su sesión (auth.setup.ts).
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    // 2. Los specs corren con la sesión del dueño, salvo que un test pida
    //    otra con test.use({ storageState: ... }).
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        storageState: E2E_USERS.owner.storageState,
      },
      dependencies: ["setup"],
    },
  ],
  // Playwright levanta su propia instancia de la app conectada a la base de
  // E2E. No reutiliza un servidor ya levantado: podría estar usando la base de
  // desarrollo. Requiere Postgres corriendo: pnpm db:up.
  webServer: {
    command: `pnpm dev --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
    // Las variables del proceso tienen prioridad sobre .env en Next.js.
    env: {
      DATABASE_URL: getE2EDatabaseUrl(),
      // El login comprueba que las peticiones vengan de esta dirección.
      BETTER_AUTH_URL: baseURL,
    },
  },
});
