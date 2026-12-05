import { expect, type Page, test } from "@playwright/test";

import { addDays, fromIsoDate, todayInTimeZone } from "../../src/lib/dates";
import { formatDate } from "../../src/lib/format";
import { insertMember, insertPlan, resetDatabase } from "./db";

// Este archivo vacía la base de E2E al empezar y prepara sus propios datos.
test.describe.configure({ mode: "serial" });

// "Hoy" en la misma zona horaria que usa la app (APP_TIME_ZONE de .env).
const today = todayInTimeZone(process.env.APP_TIME_ZONE ?? "UTC");
const display = (iso: string) => formatDate(fromIsoDate(iso));

let activeMemberId: string;
let inactiveMemberId: string;

test.beforeAll(async () => {
  await resetDatabase();
  await insertPlan({ name: "Monthly", priceCents: 3500, durationDays: 30 });
  await insertPlan({
    name: "Old Promo",
    priceCents: 1000,
    durationDays: 30,
    isActive: false,
  });
  activeMemberId = await insertMember({
    firstName: "Ana",
    lastName: "Active",
    email: "ana.active@example.com",
  });
  inactiveMemberId = await insertMember({
    firstName: "Ivan",
    lastName: "Inactive",
    email: "ivan.inactive@example.com",
    status: "INACTIVE",
  });
});

function membershipRows(page: Page) {
  return page
    .getByRole("table")
    .filter({ visible: true })
    .getByRole("row")
    .filter({ hasText: "Monthly" });
}

test.describe("Memberships", () => {
  test("asigna un plan con descuento y lo renueva sin cortes", async ({
    page,
  }) => {
    const firstEnd = addDays(today, 29);
    const renewalStart = addDays(firstEnd, 1);
    const renewalEnd = addDays(renewalStart, 29);

    await page.goto(`/members/${activeMemberId}`);
    await expect(
      page.getByText("This member has no memberships yet."),
    ).toBeVisible();

    await test.step("asignar con un precio distinto al del plan", async () => {
      await page.getByRole("button", { name: "Assign plan" }).click();
      const dialog = page.getByRole("dialog");

      // Solo los planes activos se pueden elegir.
      await expect(dialog.getByLabel("Plan").getByRole("option")).toHaveText([
        "Monthly · $35.00 · 30 days",
      ]);
      await expect(dialog.getByLabel("Start date")).toHaveValue(today);
      await expect(dialog.getByLabel("Price (USD)")).toHaveValue("35.00");
      await expect(dialog.getByLabel("Paid now (USD)")).toHaveValue("35.00");
      await expect(
        dialog.getByText(`Ends on ${display(firstEnd)} (inclusive).`),
      ).toBeVisible();

      // El pago acompaña al precio mientras no se edite a mano.
      await dialog.getByLabel("Price (USD)").fill("30");
      await expect(dialog.getByLabel("Paid now (USD)")).toHaveValue("30");
      await expect(dialog.getByText("Paid in full.")).toBeVisible();
      await dialog.getByRole("button", { name: "Assign plan" }).click();

      await expect(
        page.getByText(`Monthly assigned until ${display(firstEnd)}.`),
      ).toBeVisible();
      await expect(dialog).toBeHidden();
      await expect(membershipRows(page)).toHaveCount(1);
      await expect(membershipRows(page).first()).toContainText("$30.00");
      await expect(membershipRows(page).first()).toContainText("Active");
    });

    await test.step("rechazar fechas que se solapan", async () => {
      await page.getByRole("button", { name: "Assign plan" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Start date").fill(addDays(today, 10));
      await dialog.getByRole("button", { name: "Assign plan" }).click();

      await expect(
        dialog.getByText(/These dates overlap another membership/),
      ).toBeVisible();
      await dialog.getByRole("button", { name: "Cancel" }).click();
      await expect(dialog).toBeHidden();
    });

    await test.step("renovar: empieza el día siguiente al fin", async () => {
      await page.getByRole("button", { name: "Renew" }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByLabel("Start date")).toHaveValue(renewalStart);
      await dialog.getByRole("button", { name: "Renew" }).click();

      await expect(
        page.getByText(`Monthly assigned until ${display(renewalEnd)}.`),
      ).toBeVisible();
      await expect(dialog).toBeHidden();
      await expect(membershipRows(page)).toHaveCount(2);
      // La más reciente primero: la renovación aún no empezó.
      await expect(membershipRows(page).first()).toContainText("Upcoming");
      await expect(membershipRows(page).first()).toContainText("$35.00");
      await expect(page.getByRole("row", { name: /Total paid/ })).toContainText(
        "$65.00",
      );
    });

    await test.step("el plan cuenta sus membresías y ya no se puede borrar", async () => {
      await page.goto("/plans");
      const row = page.getByRole("row").filter({ hasText: "Monthly" });
      await expect(row).toContainText("2");
      await page.getByRole("button", { name: "Actions for Monthly" }).click();
      await expect(
        page.getByRole("menuitem", { name: "Delete (has memberships)" }),
      ).toBeDisabled();
    });
  });

  test("no permite asignar planes a un miembro inactivo", async ({ page }) => {
    await page.goto(`/members/${inactiveMemberId}`);

    await expect(
      page.getByRole("button", { name: "Assign plan" }),
    ).toBeDisabled();
  });
});
