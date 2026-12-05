/**
 * Inicia sesión una vez con cada usuario de E2E y guarda la sesión (cookies)
 * en tests/e2e/.auth/. Los specs la reutilizan con `storageState`, así no
 * repiten el login en cada test. Corre antes que los demás (proyecto "setup").
 */
import { expect, test as setup } from "@playwright/test";

import { E2E_USERS } from "./users";

for (const user of Object.values(E2E_USERS)) {
  setup(`inicia sesión como ${user.email}`, async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password").fill(user.password);
    await page.getByRole("button", { name: "Sign in" }).click();

    // El primer login compila /api/auth y el dashboard en `next dev`: puede
    // tardar bastante más que los 5 s por defecto.
    await page.waitForURL("/", { timeout: 60_000 });
    await expect(
      page.getByRole("heading", { name: "Dashboard", level: 1 }),
    ).toBeVisible();
    await page.context().storageState({ path: user.storageState });
  });
}
