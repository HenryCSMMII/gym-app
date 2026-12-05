import { expect, type Page, test } from "@playwright/test";

import { insertMember, insertPlan, resetDatabase } from "./db";
import { E2E_USERS } from "./users";

// Flujo completo y en orden: asignar (pago completo por adelantado), ver el
// recibo, cancelar la membresía por un error y volver a asignarla.
test.describe.configure({ mode: "serial" });

let memberId: string;

test.beforeAll(async () => {
  await resetDatabase();
  await insertPlan({ name: "Monthly", priceCents: 3500, durationDays: 30 });
  memberId = await insertMember({
    firstName: "Paula",
    lastName: "Payer",
    email: "paula@example.com",
  });
});

function membershipsTable(page: Page) {
  return page.getByRole("table", { name: "Memberships" });
}

function paymentsTable(page: Page) {
  return page.getByRole("table", { name: "Payments" });
}

test.describe("Payments", () => {
  test("al asignar se cobra el precio completo, por adelantado", async ({
    page,
  }) => {
    await page.goto(`/members/${memberId}`);
    await page.getByRole("button", { name: "Assign plan" }).click();
    const dialog = page.getByRole("dialog");

    // No hay pagos parciales: solo precio y método.
    await expect(dialog.getByLabel("Paid now (USD)")).toHaveCount(0);
    await expect(dialog.getByText(/Paid in full, upfront\./)).toBeVisible();
    await dialog.getByLabel("Payment method").selectOption("CARD");
    await dialog.getByRole("button", { name: "Assign plan" }).click();

    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("link", { name: "View receipt" }),
    ).toBeVisible();

    const row = membershipsTable(page).getByRole("row", { name: /Monthly/ });
    await expect(row).toContainText("$35.00");
    await expect(row).toContainText("Card");
    await expect(page.getByText(/balance/i)).toHaveCount(0);

    const payment = paymentsTable(page).getByRole("row", { name: /#1/ });
    await expect(payment).toContainText("$35.00");
    await expect(payment).toContainText(E2E_USERS.owner.name);
  });

  test("el recibo muestra el pago completo", async ({ page }) => {
    await page.goto(`/members/${memberId}`);
    await page.getByRole("link", { name: "Receipt #1" }).click();

    const receipt = page.getByRole("article", { name: "Receipt #1" });
    await expect(receipt).toContainText("Payment receipt");
    await expect(receipt).toContainText("Paula Payer");
    await expect(receipt).toContainText("Monthly");
    await expect(receipt).toContainText("Card");
    await expect(receipt).toContainText("$35.00");
    await expect(receipt).toContainText("Membership paid in full, in advance.");
    await expect(page.getByRole("button", { name: "Print" })).toBeVisible();
  });

  test("recepción no puede cancelar membresías", async ({ browser }) => {
    const context = await browser.newContext({
      baseURL: test.info().project.use.baseURL,
      storageState: E2E_USERS.staff.storageState,
    });
    const page = await context.newPage();
    await page.goto(`/members/${memberId}`);
    await expect(
      membershipsTable(page).getByRole("row", { name: /Monthly/ }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /^Cancel / })).toHaveCount(0);
    await context.close();
  });

  test("el dueño cancela una membresía mal cobrada y la vuelve a asignar", async ({
    page,
  }) => {
    await page.goto(`/members/${memberId}`);
    await page.getByRole("button", { name: /^Cancel Monthly/ }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Cancel membership" }).click();
    await expect(
      dialog.getByText("Explain why (at least 3 characters)."),
    ).toBeVisible();
    await dialog.getByLabel("Reason").fill("Wrong payment method");
    await dialog.getByRole("button", { name: "Cancel membership" }).click();

    await expect(dialog).toBeHidden();
    await expect(
      page.getByText("Monthly membership cancelled. Its payment was voided."),
    ).toBeVisible();
    const cancelled = membershipsTable(page).getByRole("row", {
      name: /Cancelled/,
    });
    await expect(cancelled).toContainText("Wrong payment method");
    await expect(
      paymentsTable(page).getByRole("row", { name: /#1/ }),
    ).toContainText("Void");

    // Se vuelve a asignar en las mismas fechas (la cancelada no se solapa).
    await page.getByRole("button", { name: "Assign plan" }).click();
    const assign = page.getByRole("dialog");
    await assign.getByLabel("Payment method").selectOption("CASH");
    await assign.getByRole("button", { name: "Assign plan" }).click();
    await expect(assign).toBeHidden();
    await expect(
      paymentsTable(page).getByRole("row", { name: /#2/ }),
    ).toContainText("Cash");

    // El recibo anulado lo explica.
    await page.getByRole("link", { name: "Receipt #1" }).click();
    const status = page.getByRole("article").getByRole("status");
    await expect(status).toContainText("VOID");
    await expect(status).toContainText("Wrong payment method");
  });

  test("la lista de membresías tiene la vista de canceladas", async ({
    page,
  }) => {
    await page.goto("/memberships?view=cancelled");
    const row = page.getByRole("row").filter({ hasText: "Paula Payer" });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("Cancelled");
  });
});
