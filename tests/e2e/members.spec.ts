import { expect, type Page, test } from "@playwright/test";

import {
  insertMember,
  insertMembership,
  insertPlan,
  resetDatabase,
} from "./db";

// Este archivo vacía la base de E2E al empezar y prepara sus propios datos.
test.describe.configure({ mode: "serial" });

let memberWithHistoryId: string;

test.beforeAll(async () => {
  await resetDatabase();

  // 12 miembros "Pager" para probar la paginación (10 por página).
  for (let i = 1; i <= 12; i++) {
    const n = String(i).padStart(2, "0");
    await insertMember({
      firstName: `Pat${n}`,
      lastName: "Pager",
      email: `pat${n}.pager@example.com`,
    });
  }
  await insertMember({
    firstName: "Olivia",
    lastName: "Offline",
    email: "olivia.offline@example.com",
    status: "INACTIVE",
  });

  // Un miembro con historial: no se puede borrar.
  const planId = await insertPlan({
    name: "Monthly",
    priceCents: 3500,
    durationDays: 30,
  });
  memberWithHistoryId = await insertMember({
    firstName: "Hugo",
    lastName: "History",
    email: "hugo.history@example.com",
  });
  await insertMembership({
    memberId: memberWithHistoryId,
    planId,
    startDate: "2026-01-01",
    endDate: "2026-01-30",
    priceCents: 3500,
  });
});

function memberRow(page: Page, name: string) {
  return page.getByRole("row").filter({ hasText: name });
}

async function openActions(page: Page, fullName: string, action: string) {
  await page.getByRole("button", { name: `Actions for ${fullName}` }).click();
  await page.getByRole("menuitem", { name: action }).click();
}

test.describe("Members", () => {
  test("pagina la lista de 10 en 10", async ({ page }) => {
    await page.goto("/members");

    await expect(page.getByText("Showing 1–10 of 14")).toBeVisible();
    await expect(page.locator("tbody tr")).toHaveCount(10);

    await page.getByRole("link", { name: "Next page" }).click();
    await expect(page).toHaveURL("/members?page=2");
    await expect(page.getByText("Showing 11–14 of 14")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Next page" }),
    ).toBeDisabled();
  });

  test("busca por nombre y filtra por estado", async ({ page }) => {
    await page.goto("/members");

    await page.getByLabel("Search members").fill("pat07");
    await expect(page).toHaveURL("/members?q=pat07");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(memberRow(page, "Pat07 Pager")).toBeVisible();

    await page.getByLabel("Search members").fill("nobody here");
    await expect(page.getByText("No members match your search")).toBeVisible();

    await page.goto("/members");
    await page.getByRole("button", { name: "Inactive" }).click();
    await expect(page).toHaveURL("/members?status=inactive");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(memberRow(page, "Olivia Offline")).toBeVisible();
  });

  test("valida el alta y rechaza emails duplicados", async ({ page }) => {
    await page.goto("/members");
    await page.getByRole("button", { name: "Add member" }).click();
    const dialog = page.getByRole("dialog");

    await dialog.getByLabel("First name").fill("Nora");
    await dialog.getByLabel("Email").fill("not-an-email");
    await dialog.getByRole("button", { name: "Add member" }).click();
    await expect(dialog.getByText("Last name is required")).toBeVisible();
    await expect(dialog.getByText("Enter a valid email address")).toBeVisible();
    await expect(dialog.getByLabel("First name")).toHaveValue("Nora");

    await dialog.getByLabel("Last name").fill("New");
    // Mismo email que otro miembro, con otras mayúsculas.
    await dialog.getByLabel("Email").fill("HUGO.History@example.com");
    await dialog.getByRole("button", { name: "Add member" }).click();
    await expect(
      dialog.getByText("Another member already uses this email."),
    ).toBeVisible();
  });

  test("da de alta, edita, desactiva y borra un miembro", async ({ page }) => {
    await page.goto("/members");

    await test.step("alta", async () => {
      await page.getByRole("button", { name: "Add member" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("First name").fill("Nora");
      await dialog.getByLabel("Last name").fill("New");
      await dialog.getByLabel("Email").fill("Nora.New@Example.com");
      await dialog.getByLabel("Phone").fill("+1 555 123 4567");
      await dialog.getByRole("button", { name: "Add member" }).click();

      await expect(page.getByText("Nora New added.")).toBeVisible();
      await expect(dialog).toBeHidden();
    });

    await test.step("ficha", async () => {
      await page.getByLabel("Search members").fill("nora");
      await expect(page).toHaveURL("/members?q=nora");
      await page.getByRole("link", { name: "Nora New" }).click();

      await expect(
        page.getByRole("heading", { level: 1, name: "Nora New" }),
      ).toBeVisible();
      // El email se guarda en minúsculas.
      await expect(
        page.getByRole("link", { name: "nora.new@example.com" }),
      ).toBeVisible();
      await expect(
        page.getByText("This member has no memberships yet."),
      ).toBeVisible();
    });

    await test.step("editar", async () => {
      await openActions(page, "Nora New", "Edit");
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Last name").fill("Newton");
      await dialog.getByRole("button", { name: "Save changes" }).click();

      await expect(page.getByText("Nora Newton updated.")).toBeVisible();
      await expect(
        page.getByRole("heading", { level: 1, name: "Nora Newton" }),
      ).toBeVisible();
    });

    await test.step("desactivar y reactivar", async () => {
      await openActions(page, "Nora Newton", "Deactivate");
      await expect(page.getByText("Nora Newton deactivated.")).toBeVisible();
      // Next conserva la lista anterior oculta en el DOM: miramos solo lo visible.
      const statusBadge = page
        .locator("[data-slot=badge]")
        .filter({ visible: true });
      await expect(statusBadge).toHaveText("Inactive");

      await openActions(page, "Nora Newton", "Reactivate");
      await expect(page.getByText("Nora Newton reactivated.")).toBeVisible();
      await expect(statusBadge).toHaveText("Active");
    });

    await test.step("borrar (vuelve a la lista)", async () => {
      await openActions(page, "Nora Newton", "Delete");
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Delete" })
        .click();

      await expect(page.getByText("Member deleted.")).toBeVisible();
      await expect(page).toHaveURL("/members");
      await expect(memberRow(page, "Nora Newton")).toHaveCount(0);
    });
  });

  test("no permite borrar un miembro con membresías", async ({ page }) => {
    await page.goto(`/members/${memberWithHistoryId}`);

    await expect(
      page.getByText("1 membership, most recent first."),
    ).toBeVisible();
    const memberships = page.getByRole("table", { name: "Memberships" });
    await expect(
      memberships.getByRole("cell", { name: "Monthly", exact: true }),
    ).toBeVisible();
    await expect(
      memberships.getByRole("cell", {
        name: "Jan 1, 2026 – Jan 30, 2026",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      memberships.getByRole("row", { name: /Jan 1, 2026 – Jan 30, 2026/ }),
    ).toContainText("$35.00");

    await page
      .getByRole("button", { name: "Actions for Hugo History" })
      .click();
    await expect(
      page.getByRole("menuitem", { name: "Delete (has memberships)" }),
    ).toBeDisabled();
  });

  test("muestra 'Member not found' para un id inexistente", async ({
    page,
  }) => {
    await page.goto("/members/cdoesnotexist0000000000");

    await expect(
      page.getByRole("heading", { name: "Member not found" }),
    ).toBeVisible();
  });
});
