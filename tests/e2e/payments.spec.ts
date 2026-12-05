import { expect, type Page, test } from "@playwright/test";

import { insertMember, insertPlan, resetDatabase } from "./db";
import { E2E_USERS } from "./users";

// Flujo completo y en orden: asignar con pago parcial, cobrar el resto en
// cuotas, ver el recibo y anular un pago.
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

function paymentsCard(page: Page) {
  return page
    .locator("[data-slot=card]")
    .filter({ has: page.getByText("Payments", { exact: true }) });
}

test.describe("Payments", () => {
  test("asigna un plan con pago parcial y deja saldo", async ({ page }) => {
    await page.goto(`/members/${memberId}`);
    await page.getByRole("button", { name: "Assign plan" }).click();
    const dialog = page.getByRole("dialog");

    await dialog.getByLabel("Paid now (USD)").fill("40");
    await expect(dialog.getByText("That's more than the price.")).toBeVisible();
    await dialog.getByRole("button", { name: "Assign plan" }).click();
    await expect(
      dialog.getByText("Can't be more than the price."),
    ).toBeVisible();

    await dialog.getByLabel("Paid now (USD)").fill("20");
    await expect(dialog.getByText("Balance due: $15.00")).toBeVisible();
    await dialog.getByLabel("Payment method").selectOption("CARD");
    await dialog.getByRole("button", { name: "Assign plan" }).click();

    await expect(dialog).toBeHidden();
    await expect(
      page.getByText(/Balance due: \$15\.00\./).first(),
    ).toBeVisible();
    const card = paymentsCard(page);
    await expect(card).toContainText("Due $15.00");
    await expect(card.getByRole("row", { name: /#1/ })).toContainText("Card");
    await expect(card.getByRole("row", { name: /#1/ })).toContainText(
      E2E_USERS.owner.name,
    );
  });

  test("cobra en cuotas sin pasarse del saldo", async ({ page }) => {
    await page.goto(`/members/${memberId}`);
    const card = paymentsCard(page);
    await card.getByRole("button", { name: "Record payment" }).click();
    const dialog = page.getByRole("dialog");

    // Propone cobrar todo el saldo.
    await expect(dialog.getByLabel("Amount (USD)")).toHaveValue("15.00");
    await dialog.getByLabel("Amount (USD)").fill("20");
    await dialog.getByRole("button", { name: "Record payment" }).click();
    await expect(
      dialog.getByText("That's more than the balance due."),
    ).toBeVisible();

    await dialog.getByLabel("Amount (USD)").fill("10");
    await dialog.getByLabel("Note (optional)").fill("Second installment");
    await dialog.getByRole("button", { name: "Record payment" }).click();

    await expect(dialog).toBeHidden();
    await expect(
      page.getByText("Payment recorded (receipt #2). Balance due: $5.00."),
    ).toBeVisible();
    await expect(card).toContainText("Due $5.00");
  });

  test("el recibo muestra el pago y el saldo restante", async ({ page }) => {
    await page.goto(`/members/${memberId}`);
    await page.getByRole("link", { name: "Receipt #2" }).click();

    const receipt = page.getByRole("article", { name: "Receipt #2" });
    await expect(receipt).toContainText("Payment receipt");
    await expect(receipt).toContainText("Paula Payer");
    await expect(receipt).toContainText("Monthly");
    await expect(receipt).toContainText("Cash");
    await expect(receipt).toContainText("Second installment");
    await expect(receipt).toContainText("$10.00");
    await expect(receipt).toContainText(
      "Balance due after this payment: $5.00",
    );
    await expect(page.getByRole("button", { name: "Print" })).toBeVisible();
  });

  test("la lista de membresías muestra el saldo y la vista 'With balance'", async ({
    page,
  }) => {
    await page.goto("/memberships?view=balance");
    const row = page.getByRole("row").filter({ hasText: "Paula Payer" });
    await expect(row).toContainText("$35.00");
    await expect(row).toContainText("$5.00");
  });

  test("recepción cobra pero no anula", async ({ browser }) => {
    const context = await browser.newContext({
      baseURL: test.info().project.use.baseURL,
      storageState: E2E_USERS.staff.storageState,
    });
    const page = await context.newPage();
    await page.goto(`/members/${memberId}`);

    const card = paymentsCard(page);
    await expect(
      card.getByRole("button", { name: "Record payment" }),
    ).toBeVisible();
    await expect(card.getByRole("button", { name: /^Void/ })).toHaveCount(0);
    await context.close();
  });

  test("el dueño anula un pago: deja de contar y el recibo queda VOID", async ({
    page,
  }) => {
    await page.goto(`/members/${memberId}`);
    const card = paymentsCard(page);
    await card.getByRole("button", { name: "Void receipt #2" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Void payment" }).click();
    await expect(
      dialog.getByText("Explain why (at least 3 characters)."),
    ).toBeVisible();
    await dialog.getByLabel("Reason").fill("Recorded by mistake");
    await dialog.getByRole("button", { name: "Void payment" }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText("Receipt #2 voided.")).toBeVisible();
    await expect(card).toContainText("Due $15.00");
    await expect(card.getByRole("row", { name: /#2/ })).toContainText("Void");

    await page.getByRole("link", { name: "Receipt #2" }).click();
    await expect(page.getByRole("article").getByRole("status")).toContainText(
      "VOID",
    );
    await expect(page.getByRole("article").getByRole("status")).toContainText(
      "Recorded by mistake",
    );
  });
});
