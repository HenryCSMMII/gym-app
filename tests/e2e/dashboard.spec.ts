import { expect, type Page, test } from "@playwright/test";

import {
  addDays,
  addMonths,
  startOfDayInTimeZone,
  todayInTimeZone,
} from "../../src/lib/dates";
import { formatMonth } from "../../src/lib/format";
import {
  insertMember,
  insertMembership,
  insertPlan,
  resetDatabase,
} from "./db";

// Fechas relativas a "hoy" en la zona del gimnasio (APP_TIME_ZONE de .env).
const timeZone = process.env.APP_TIME_ZONE ?? "UTC";
const today = todayInTimeZone(timeZone);
const lastMonthStart = addMonths(today, -1);
/** Un instante a mitad del mes anterior (venta del mes pasado). */
const soldLastMonth = new Date(
  startOfDayInTimeZone(addDays(lastMonthStart, 10), timeZone).getTime() +
    12 * 3600 * 1000,
);
const soldThisMonth = new Date();

test.beforeAll(async () => {
  await resetDatabase();
  const planId = await insertPlan({
    name: "Monthly",
    priceCents: 3500,
    durationDays: 30,
  });

  async function member(
    firstName: string,
    status: "ACTIVE" | "INACTIVE" = "ACTIVE",
  ) {
    return insertMember({
      firstName,
      lastName: "Test",
      email: `${firstName.toLowerCase()}@example.com`,
      phone: firstName === "Ben" ? "+1 555 000 1111" : null,
      status,
    });
  }
  async function membership(
    memberId: string,
    start: number,
    pricePaidCents: number,
    createdAt: Date,
  ) {
    await insertMembership({
      memberId,
      planId,
      startDate: addDays(today, start),
      endDate: addDays(today, start + 29),
      pricePaidCents,
      createdAt,
    });
  }

  // Ana: vigente, vendida este mes.
  await membership(await member("Ana"), -5, 3500, soldThisMonth);
  // Ben: vence en 3 días y NO renovó → "Ending this week".
  await membership(await member("Ben"), -26, 3500, soldLastMonth);
  // Cara: vence en 2 días pero YA renovó → no aparece.
  const cara = await member("Cara");
  await membership(cara, -27, 3500, soldLastMonth);
  await membership(cara, 3, 3000, soldThisMonth);
  // Dan: venció hace 5 días y no renovó → "Recently lapsed".
  await membership(await member("Dan"), -34, 3500, soldLastMonth);
  // Ivy: venció hace 5 días pero está inactiva → no aparece.
  await membership(await member("Ivy", "INACTIVE"), -34, 3500, soldLastMonth);
});

function tile(page: Page, label: string) {
  return page
    .getByRole("region", { name: "Key metrics" })
    .locator('[data-slot="card"]')
    .filter({ hasText: label });
}

test.describe("Dashboard", () => {
  test("abre el dashboard y muestra su título", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveTitle("Dashboard · Gym App");
    await expect(
      page.getByRole("heading", { level: 1, name: "Dashboard" }),
    ).toBeVisible();
  });

  test("muestra los indicadores del gimnasio", async ({ page }) => {
    await page.goto("/");

    // Ana, Ben y Cara tienen plan vigente; Dan no. Ivy está inactiva.
    await expect(tile(page, "Members with an active plan")).toContainText(
      "3of 4 active members",
    );
    // Ventas de este mes: Ana $35 + renovación de Cara $30 = $65.
    // Mes anterior: Ben + Cara + Dan + Ivy = $140 → −$75.
    await expect(tile(page, "Revenue this month")).toContainText("$65.00");
    await expect(tile(page, "Revenue this month")).toContainText(
      `−$75.00 vs ${formatMonth(lastMonthStart)}`,
    );
    await expect(tile(page, "Ending this week")).toContainText("1");
    await expect(tile(page, "New members this month")).toContainText("5");
  });

  test("lista a quién llamar para renovar", async ({ page }) => {
    await page.goto("/");

    const endingSoon = page.getByRole("list", { name: "Ending this week" });
    await expect(endingSoon.getByRole("listitem")).toHaveCount(1);
    await expect(endingSoon).toContainText("Ben Test");
    await expect(endingSoon).toContainText("Ends in 3 days");
    await expect(
      endingSoon.getByRole("link", { name: "+1 555 000 1111" }),
    ).toHaveAttribute("href", "tel:+15550001111");

    const lapsed = page.getByRole("list", { name: "Recently lapsed" });
    await expect(lapsed.getByRole("listitem")).toHaveCount(1);
    await expect(lapsed).toContainText("Dan Test");
    await expect(lapsed).toContainText("5 days ago");

    await endingSoon.getByRole("link", { name: "Ben Test" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Ben Test" }),
    ).toBeVisible();
  });

  test("navega a Members desde el sidebar", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("link", { name: "Members", exact: true }).click();

    await expect(page).toHaveURL("/members");
    await expect(
      page.getByRole("heading", { level: 1, name: "Members" }),
    ).toBeVisible();
  });
});
