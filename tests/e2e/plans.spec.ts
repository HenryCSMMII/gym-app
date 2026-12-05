import { expect, type Page, test } from "@playwright/test";

import { resetDatabase } from "./db";

// Este archivo vacía la base de E2E al empezar y sus tests dependen del
// orden: el primero verifica el estado vacío.
test.describe.configure({ mode: "serial" });
test.beforeAll(resetDatabase);

function planRow(page: Page, name: string) {
  return page.getByRole("row").filter({ hasText: name });
}

async function openRowAction(page: Page, planName: string, action: string) {
  await page.getByRole("button", { name: `Actions for ${planName}` }).click();
  await page.getByRole("menuitem", { name: action }).click();
}

test.describe("Plans", () => {
  test("muestra el estado vacío cuando no hay planes", async ({ page }) => {
    await page.goto("/plans");

    await expect(page.getByText("No plans yet")).toBeVisible();
  });

  test("valida el formulario y conserva lo escrito", async ({ page }) => {
    await page.goto("/plans");
    await page.getByRole("button", { name: "New plan" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name").fill("Weekend Pass");
    await dialog.getByLabel("Price (USD)").fill("abc");
    await dialog.getByRole("button", { name: "Create plan" }).click();

    await expect(
      dialog.getByText("Enter a price like 35 or 35.50"),
    ).toBeVisible();
    await expect(dialog.getByLabel("Name")).toHaveValue("Weekend Pass");
  });

  test("crea, edita, desactiva y borra un plan", async ({ page }) => {
    await page.goto("/plans");

    await test.step("crear", async () => {
      await page.getByRole("button", { name: "New plan" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Name").fill("Monthly");
      await dialog.getByLabel("Price (USD)").fill("35");
      await dialog.getByLabel("Duration (days)").fill("30");
      await dialog.getByRole("button", { name: "Create plan" }).click();

      await expect(page.getByText('Plan "Monthly" created.')).toBeVisible();
      await expect(dialog).toBeHidden();
      const row = planRow(page, "Monthly");
      await expect(row).toContainText("$35.00");
      await expect(row).toContainText("30 days");
      await expect(row).toContainText("Active");
    });

    await test.step("rechazar un nombre duplicado", async () => {
      await page.getByRole("button", { name: "New plan" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Name").fill("monthly");
      await dialog.getByLabel("Price (USD)").fill("40");
      await dialog.getByRole("button", { name: "Create plan" }).click();

      await expect(
        dialog.getByText("A plan with this name already exists."),
      ).toBeVisible();
      await dialog.getByRole("button", { name: "Cancel" }).click();
      await expect(dialog).toBeHidden();
    });

    await test.step("editar", async () => {
      await openRowAction(page, "Monthly", "Edit");
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByLabel("Price (USD)")).toHaveValue("35.00");
      await dialog.getByLabel("Price (USD)").fill("39.90");
      await dialog.getByRole("button", { name: "Save changes" }).click();

      await expect(page.getByText('Plan "Monthly" updated.')).toBeVisible();
      await expect(planRow(page, "Monthly")).toContainText("$39.90");
    });

    await test.step("desactivar y reactivar", async () => {
      await openRowAction(page, "Monthly", "Deactivate");
      await expect(planRow(page, "Monthly")).toContainText("Inactive");

      await openRowAction(page, "Monthly", "Activate");
      await expect(planRow(page, "Monthly")).not.toContainText("Inactive");
    });

    await test.step("borrar", async () => {
      await openRowAction(page, "Monthly", "Delete");
      const confirm = page.getByRole("alertdialog");
      await expect(confirm).toContainText('Delete "Monthly"?');
      await confirm.getByRole("button", { name: "Delete" }).click();

      await expect(page.getByText("Plan deleted.")).toBeVisible();
      await expect(planRow(page, "Monthly")).toHaveCount(0);
      await expect(page.getByText("No plans yet")).toBeVisible();
    });
  });
});
