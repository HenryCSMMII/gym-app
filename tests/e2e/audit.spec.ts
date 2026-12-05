import { expect, type Page, test } from "@playwright/test";

import { insertMember, insertPlan, resetDatabase } from "./db";
import { E2E_USERS } from "./users";

// Auditoría: recepción hace un cambio (y no puede ver el registro); el dueño
// hace otro y ve ambos, con quién los hizo. Los tests dependen del orden.
// Los datos de partida se insertan por SQL: no dejan registro de auditoría.
test.describe.configure({ mode: "serial" });

let memberId: string;

test.beforeAll(async () => {
  await resetDatabase();
  await insertPlan({ name: "Monthly", priceCents: 3500, durationDays: 30 });
  memberId = await insertMember({
    firstName: "Ana",
    lastName: "Audit",
    email: "ana.audit@example.com",
  });
});

function activityRow(page: Page, text: string) {
  return page
    .getByRole("table", { name: "Activity log" })
    .getByRole("row")
    .filter({ hasText: text });
}

test.describe("Recepción", () => {
  test.use({ storageState: E2E_USERS.staff.storageState });

  test("asigna una membresía con descuento y no ve la auditoría", async ({
    page,
  }) => {
    await page.goto(`/members/${memberId}`);
    await page.getByRole("button", { name: "Assign plan" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Price (USD)").fill("30");
    await dialog.getByRole("button", { name: "Assign plan" }).click();
    await expect(page.getByText(/^Monthly assigned until/)).toBeVisible();

    // Ni el historial en la ficha ni el enlace en el menú.
    await expect(
      page.getByRole("heading", { name: "Change history" }),
    ).toHaveCount(0);
    await expect(
      page
        .getByRole("navigation", { name: "Main navigation" })
        .getByRole("link", { name: "Activity" }),
    ).toHaveCount(0);

    // Y aunque escriba la URL, no ve datos.
    await page.goto("/audit");
    await expect(
      page.getByText("Only owners can see the activity log"),
    ).toBeVisible();
    await expect(page.getByRole("table", { name: "Activity log" })).toHaveCount(
      0,
    );
  });
});

test.describe("Dueño", () => {
  test("ve quién hizo cada cambio, con el antes y el después", async ({
    page,
  }) => {
    await test.step("editar el precio de un plan", async () => {
      await page.goto("/plans");
      await page.getByRole("button", { name: "Actions for Monthly" }).click();
      await page.getByRole("menuitem", { name: "Edit" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Price (USD)").fill("39.90");
      await dialog.getByRole("button", { name: "Save changes" }).click();
      await expect(page.getByText('Plan "Monthly" updated.')).toBeVisible();
    });

    await test.step("abrir Activity desde el menú", async () => {
      await page
        .getByRole("navigation", { name: "Main navigation" })
        .getByRole("link", { name: "Activity" })
        .click();
      await expect(
        page.getByRole("heading", { name: "Activity", level: 1 }),
      ).toBeVisible();
    });

    await test.step("el cambio del dueño, con el precio anterior y el nuevo", async () => {
      const row = activityRow(page, "Plan edited");
      await expect(row).toHaveCount(1);
      await expect(row).toContainText(E2E_USERS.owner.name);
      await expect(row).toContainText("$35.00");
      await expect(row).toContainText("$39.90");
    });

    await test.step("la membresía que asignó recepción, con su descuento", async () => {
      const row = activityRow(page, "Membership assigned");
      await expect(row).toHaveCount(1);
      await expect(row).toContainText(E2E_USERS.staff.name);
      await expect(row).toContainText("Monthly · Ana Audit");
      await expect(row).toContainText("Discount $5.00");
    });
  });

  test("filtra por tipo de registro", async ({ page }) => {
    await page.goto("/audit");
    await page.getByLabel("Type").selectOption("plan");
    await page.getByRole("button", { name: "Apply filters" }).click();

    await expect(page).toHaveURL(/type=plan/);
    await expect(activityRow(page, "Plan edited")).toHaveCount(1);
    await expect(activityRow(page, "Membership assigned")).toHaveCount(0);

    await page.getByRole("link", { name: "Clear filters" }).click();
    await expect(activityRow(page, "Membership assigned")).toHaveCount(1);
  });

  test("en un celular (390px) la página no se desborda", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/audit");
    await expect(activityRow(page, "Plan edited")).toHaveCount(1);

    // La tabla se desplaza dentro de su recuadro; la página, no.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("ve el historial de cambios en la ficha del miembro", async ({
    page,
  }) => {
    await page.goto(`/members/${memberId}`);

    const history = page.getByRole("table", { name: "Change history" });
    await expect(history).toBeVisible();
    await expect(
      history.getByRole("row").filter({ hasText: "Membership assigned" }),
    ).toContainText(E2E_USERS.staff.name);
    // El cambio del plan no es de este miembro.
    await expect(
      history.getByRole("row").filter({ hasText: "Plan edited" }),
    ).toHaveCount(0);
  });
});
