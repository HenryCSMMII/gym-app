import { defineConfig, devices } from "@playwright/test";

// Puerto propio para E2E, para no chocar con otros servidores en el 3000.
const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  // En CI falla si alguien dejó un test.only por error.
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    // Guarda una traza (pasos, red, DOM) solo cuando un test falla y se reintenta.
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Playwright levanta la app antes de los tests (y reutiliza una ya levantada
  // en local). Requiere la base de datos corriendo: pnpm db:up.
  webServer: {
    command: `pnpm dev --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
