import { expect, type Page, test } from "@playwright/test";

import { resetDatabase } from "./db";
import { E2E_USERS } from "./users";

// Los tests de este archivo dependen del orden: crean a "Nina New" y luego
// la modifican. No tocan a los usuarios de E2E (owner/staff), que comparten
// los demás archivos.
test.describe.configure({ mode: "serial" });
test.beforeAll(resetDatabase);

const nina = {
  name: "Nina New",
  email: "nina@e2e.test",
  password: "nina-first-password",
  newPassword: "nina-second-password",
};

const signedOut = { cookies: [], origins: [] };

function userRow(page: Page, name: string) {
  return page.getByRole("row").filter({ hasText: name });
}

async function openRowAction(page: Page, name: string, action: string) {
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  await page.getByRole("menuitem", { name: action }).click();
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test.describe("Users (dueño)", () => {
  test("el dueño ve la sección y su propia cuenta no se edita", async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Users" })
      .click();

    await expect(
      page.getByRole("heading", { name: "Users", level: 1 }),
    ).toBeVisible();
    const ownRow = userRow(page, E2E_USERS.owner.email);
    await expect(ownRow).toContainText("(you)");
    await expect(
      page.getByRole("button", { name: `Actions for ${E2E_USERS.owner.name}` }),
    ).toHaveCount(0);
  });

  test("valida el alta, rechaza emails repetidos y crea el usuario", async ({
    page,
  }) => {
    await page.goto("/users");
    await page.getByRole("button", { name: "New user" }).click();
    const dialog = page.getByRole("dialog");

    await dialog.getByLabel("Name").fill(nina.name);
    await dialog.getByLabel("Email").fill(E2E_USERS.staff.email);
    await dialog.getByLabel("Initial password").fill("short");
    await dialog.getByRole("button", { name: "Create user" }).click();

    await expect(dialog.getByText("Use at least 12 characters.")).toBeVisible();
    // Conserva lo escrito, salvo la contraseña.
    await expect(dialog.getByLabel("Name")).toHaveValue(nina.name);
    await expect(dialog.getByLabel("Initial password")).toHaveValue("");

    await dialog.getByLabel("Initial password").fill(nina.password);
    await dialog.getByRole("button", { name: "Create user" }).click();
    await expect(
      dialog.getByText("Another user already uses this email."),
    ).toBeVisible();

    await dialog.getByLabel("Email").fill(nina.email);
    await dialog.getByLabel("Initial password").fill(nina.password);
    await dialog.getByRole("button", { name: "Create user" }).click();

    await expect(dialog).toBeHidden();
    await expect(
      page.getByText(`${nina.name} can now sign in as staff.`),
    ).toBeVisible();
    const row = userRow(page, nina.email);
    await expect(row).toContainText("Staff");
    await expect(row).toContainText("Active");
  });

  test("cambia el rol", async ({ page }) => {
    await page.goto("/users");

    await openRowAction(page, nina.name, "Make owner");
    await expect(userRow(page, nina.email)).toContainText("Owner");

    await openRowAction(page, nina.name, "Make staff");
    await expect(userRow(page, nina.email)).toContainText("Staff");
  });

  test("cambia la contraseña", async ({ page }) => {
    await page.goto("/users");
    await openRowAction(page, nina.name, "Change password");

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("New password").fill(nina.newPassword);
    await dialog.getByRole("button", { name: "Change password" }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText(/Password changed/)).toBeVisible();
  });

  test("desactiva y reactiva", async ({ page }) => {
    await page.goto("/users");
    await openRowAction(page, nina.name, "Deactivate");
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Deactivate" })
      .click();

    await expect(userRow(page, nina.email)).toContainText("Deactivated");

    await openRowAction(page, nina.name, "Reactivate");
    await expect(userRow(page, nina.email)).toContainText("Active");
  });
});

test.describe("Users (el usuario creado)", () => {
  test.use({ storageState: signedOut });

  test("entra con la contraseña nueva, no con la anterior", async ({
    page,
  }) => {
    await signIn(page, nina.email, nina.password);
    await expect(page.getByText("Invalid email or password.")).toBeVisible();

    await signIn(page, nina.email, nina.newPassword);
    await expect(
      page.getByRole("heading", { name: "Dashboard", level: 1 }),
    ).toBeVisible();
    // Es staff: no ve la sección de usuarios.
    await expect(
      page
        .getByRole("navigation", { name: "Main navigation" })
        .getByRole("link", { name: "Users" }),
    ).toHaveCount(0);
  });
});

test.describe("Users (desactivación)", () => {
  test("un usuario desactivado no puede entrar", async ({ page, browser }) => {
    await page.goto("/users");
    await openRowAction(page, nina.name, "Deactivate");
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Deactivate" })
      .click();
    await expect(userRow(page, nina.email)).toContainText("Deactivated");

    const context = await browser.newContext({
      baseURL: test.info().project.use.baseURL,
      storageState: signedOut,
    });
    const ninaPage = await context.newPage();
    await signIn(ninaPage, nina.email, nina.newPassword);
    await expect(
      ninaPage.getByText("This account has been deactivated."),
    ).toBeVisible();
    await context.close();
  });
});

test.describe("Users (recepción)", () => {
  test.use({ storageState: E2E_USERS.staff.storageState });

  test("recepción no ve ni administra usuarios", async ({ page }) => {
    await page.goto("/users");

    await expect(page.getByText("Only owners can manage users")).toBeVisible();
    await expect(page.getByRole("button", { name: "New user" })).toHaveCount(0);
    await expect(page.getByText(E2E_USERS.owner.email)).toHaveCount(0);
  });
});
