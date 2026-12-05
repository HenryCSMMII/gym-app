import { expect, type Page, test } from "@playwright/test";

import { insertMember, insertPlan, resetDatabase } from "./db";
import { E2E_USERS } from "./users";

test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  await resetDatabase();
  await insertPlan({ name: "Monthly", priceCents: 3500, durationDays: 30 });
  await insertMember({
    firstName: "Rita",
    lastName: "Runner",
    email: "rita@example.com",
  });
});

const signedOut = { cookies: [], origins: [] };

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test.describe("Login (sin sesión)", () => {
  test.use({ storageState: signedOut });

  test("sin sesión, las páginas llevan al login", async ({ page }) => {
    await page.goto("/members");

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  test("valida el formulario", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.getByText("Enter a valid email address.")).toBeVisible();
    await expect(page.getByText("Enter your password.")).toBeVisible();
  });

  test("rechaza una contraseña incorrecta sin revelar si el email existe", async ({
    page,
  }) => {
    await signIn(page, E2E_USERS.owner.email, "wrong-password-123");

    await expect(page.getByText("Invalid email or password.")).toBeVisible();
    // Conserva el email; la contraseña no.
    await expect(page.getByLabel("Email")).toHaveValue(E2E_USERS.owner.email);
    await expect(page.getByLabel("Password")).toHaveValue("");

    await signIn(page, "nobody@e2e.test", "wrong-password-123");
    await expect(page.getByText("Invalid email or password.")).toBeVisible();
  });

  test("inicia y cierra sesión", async ({ page }) => {
    const { staff } = E2E_USERS;
    await signIn(page, staff.email, staff.password);

    await expect(
      page.getByRole("heading", { name: "Dashboard", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText(staff.name)).toBeVisible();
    await expect(page.getByText(`Staff · ${staff.email}`)).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    // La sesión ya no vale: volver atrás no da acceso.
    await page.goto("/members");
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("Permisos de recepción (staff)", () => {
  test.use({ storageState: E2E_USERS.staff.storageState });

  test("ve los planes, pero no puede crearlos ni editarlos", async ({
    page,
  }) => {
    await page.goto("/plans");

    await expect(page.getByRole("cell", { name: "Monthly" })).toBeVisible();
    await expect(page.getByRole("button", { name: "New plan" })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Actions for Monthly" }),
    ).toHaveCount(0);
  });

  test("edita miembros, pero no puede borrarlos", async ({ page }) => {
    await page.goto("/members");
    await page.getByRole("button", { name: "Actions for Rita Runner" }).click();

    await expect(page.getByRole("menuitem", { name: "Edit" })).toBeVisible();
    await expect(
      page.getByRole("menuitem", { name: "Deactivate" }),
    ).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /Delete/ })).toHaveCount(0);
  });
});

test.describe("Permisos del dueño (owner)", () => {
  test("ve todas las acciones", async ({ page }) => {
    await page.goto("/plans");
    await expect(page.getByRole("button", { name: "New plan" })).toBeVisible();

    await page.goto("/members");
    await page.getByRole("button", { name: "Actions for Rita Runner" }).click();
    await expect(page.getByRole("menuitem", { name: "Delete" })).toBeVisible();
  });
});
