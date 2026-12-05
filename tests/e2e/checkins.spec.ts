import { expect, type Page, test } from "@playwright/test";

import { addDays, todayInTimeZone } from "../../src/lib/dates";
import {
  insertMember,
  insertMembership,
  insertPlan,
  resetDatabase,
} from "./db";
import { E2E_USERS } from "./users";

test.describe.configure({ mode: "serial" });

const today = todayInTimeZone(process.env.APP_TIME_ZONE ?? "UTC");
const ids: Record<string, string> = {};

test.beforeAll(async () => {
  await resetDatabase();
  const monthly = await insertPlan({
    name: "Monthly",
    priceCents: 3500,
    durationDays: 30,
  });

  // [nombre, apellido, estado, membresía (días desde hoy) o null]
  const cases = [
    ["Ana", "Active", "ACTIVE", { start: -5, end: 24 }],
    ["Eve", "Ending", "ACTIVE", { start: -27, end: 2 }],
    ["Ned", "Noplan", "ACTIVE", null],
    ["Iris", "Inactive", "INACTIVE", { start: -5, end: 24 }],
  ] as const;

  for (const [firstName, lastName, status, membership] of cases) {
    const memberId = await insertMember({
      firstName,
      lastName,
      email: `${firstName.toLowerCase()}@example.com`,
      status,
    });
    ids[firstName] = memberId;
    if (membership) {
      await insertMembership({
        memberId,
        planId: monthly,
        startDate: addDays(today, membership.start),
        endDate: addDays(today, membership.end),
        priceCents: 3500,
        createdAt: new Date(Date.now() - 86_400_000 * 30),
      });
    }
  }
});

async function search(page: Page, text: string) {
  await page.getByLabel("Find a member").fill(text);
  await expect(page).toHaveURL(new RegExp(`q=${text}`));
}

function result(page: Page, name: string) {
  return page
    .getByRole("list", { name: "Search results" })
    .getByRole("listitem", { name });
}

test.describe("Check-in", () => {
  test("registra la entrada de un miembro con membresía vigente", async ({
    page,
  }) => {
    await page.goto("/check-in");
    await expect(
      page.getByText("Nobody has checked in yet today."),
    ).toBeVisible();

    await search(page, "Ana");
    const ana = result(page, "Ana Active");
    await expect(ana).toContainText("Monthly · until");
    await ana.getByRole("button", { name: "Check in Ana Active" }).click();

    await expect(
      page.getByText("Ana Active checked in · membership ends in 24 days."),
    ).toBeVisible();
    // Ya no se puede volver a registrar hoy.
    await expect(ana).toContainText("Checked in at");
    await expect(ana.getByRole("button")).toHaveCount(0);

    const todays = page.getByRole("table");
    await expect(todays).toContainText("Ana Active");
    await expect(todays).toContainText(E2E_USERS.owner.name);
  });

  test("recuerda renovar si la membresía vence pronto", async ({ page }) => {
    await page.goto("/check-in?q=Eve");
    await result(page, "Eve Ending")
      .getByRole("button", { name: "Check in Eve Ending" })
      .click();

    await expect(
      page.getByText(
        "Eve Ending checked in · membership ends in 2 days. Remind them to renew.",
      ),
    ).toBeVisible();
  });

  test("bloquea a quien no tiene membresía vigente o está inactivo", async ({
    page,
  }) => {
    await page.goto("/check-in?q=Ned");
    const ned = result(page, "Ned Noplan");
    await expect(ned).toContainText("No active membership");
    await expect(ned.getByRole("button")).toHaveCount(0);
    await ned.getByRole("link", { name: "Open member to renew" }).click();
    await expect(page).toHaveURL(`/members/${ids.Ned}`);

    await page.goto("/check-in?q=Iris");
    const iris = result(page, "Iris Inactive");
    await expect(iris).toContainText("Inactive member");
    await expect(iris.getByRole("button")).toHaveCount(0);
  });

  test("recepción también registra entradas", async ({ browser }) => {
    const context = await browser.newContext({
      baseURL: test.info().project.use.baseURL,
      storageState: E2E_USERS.staff.storageState,
    });
    const page = await context.newPage();
    await page.goto("/check-in?q=Ana");
    // Ana ya entró hoy (primer test): recepción lo ve.
    await expect(result(page, "Ana Active")).toContainText("Checked in at");
    await context.close();
  });

  test("el dashboard y la ficha cuentan las visitas", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("link", { name: /Check-ins today/ }),
    ).toContainText("2");

    await page.goto(`/members/${ids.Ana}`);
    await expect(page.getByText("1 visit this month.")).toBeVisible();
    await expect(
      page.getByRole("list", { name: "Recent visits" }),
    ).toBeVisible();
  });
});
