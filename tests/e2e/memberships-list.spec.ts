import { expect, type Page, test } from "@playwright/test";

import { addDays, todayInTimeZone } from "../../src/lib/dates";
import {
  insertMember,
  insertMembership,
  insertPlan,
  resetDatabase,
} from "./db";

// Una membresía de cada estado, con fechas relativas a "hoy" (zona del gimnasio).
const today = todayInTimeZone(process.env.APP_TIME_ZONE ?? "UTC");

test.beforeAll(async () => {
  await resetDatabase();
  const monthly = await insertPlan({
    name: "Monthly",
    priceCents: 3500,
    durationDays: 30,
  });
  const annual = await insertPlan({
    name: "Annual",
    priceCents: 30000,
    durationDays: 365,
  });

  const cases = [
    { name: "Alice Active", start: -5, end: 24, planId: monthly, paid: 3500 },
    { name: "Ethan Ending", start: -27, end: 2, planId: monthly, paid: 2500 },
    { name: "Uma Upcoming", start: 5, end: 369, planId: annual, paid: 30000 },
    { name: "Eve Expired", start: -40, end: -11, planId: monthly, paid: 3000 },
  ];
  for (const { name, start, end, planId, paid } of cases) {
    const [firstName, lastName] = name.split(" ");
    const memberId = await insertMember({
      firstName,
      lastName,
      email: `${firstName.toLowerCase()}@example.com`,
    });
    await insertMembership({
      memberId,
      planId,
      startDate: addDays(today, start),
      endDate: addDays(today, end),
      pricePaidCents: paid,
    });
  }
});

function rowFor(page: Page, memberName: string) {
  return page.locator("tbody tr").filter({ hasText: memberName });
}

function sortLink(page: Page, column: string) {
  return page
    .getByRole("columnheader", { name: new RegExp(`^${column}`) })
    .getByRole("link", { name: column, exact: true });
}

function viewTab(page: Page, label: string) {
  return page
    .getByRole("navigation", { name: "Membership views" })
    .getByRole("link", { name: new RegExp(`^${label}`) });
}

test.describe("Memberships list", () => {
  test("muestra todas con su estado y color", async ({ page }) => {
    await page.goto("/memberships");

    await expect(viewTab(page, "All")).toHaveText("All4");
    await expect(viewTab(page, "Active")).toHaveText("Active2");
    await expect(viewTab(page, "Upcoming")).toHaveText("Upcoming1");
    await expect(viewTab(page, "Expired")).toHaveText("Expired1");

    // El color de la fila sigue al estado (data-status) y el badge lo nombra.
    const expected = [
      ["Alice Active", "ACTIVE", "Active"],
      ["Ethan Ending", "EXPIRING", "Ends in 2 days"],
      ["Uma Upcoming", "UPCOMING", "Upcoming"],
      ["Eve Expired", "EXPIRED", "Expired"],
    ] as const;
    for (const [name, status, label] of expected) {
      const row = rowFor(page, name);
      await expect(row).toHaveAttribute("data-status", status);
      await expect(row).toContainText(label);
    }
  });

  test("filtra por vista y ordena las activas por vencimiento", async ({
    page,
  }) => {
    await page.goto("/memberships");

    await viewTab(page, "Active").click();
    await expect(page).toHaveURL("/memberships?view=active");
    await expect(viewTab(page, "Active")).toHaveAttribute(
      "aria-current",
      "page",
    );
    // Las que vencen antes, primero.
    await expect(page.locator("tbody tr")).toHaveCount(2);
    await expect(page.locator("tbody tr").first()).toContainText(
      "Ethan Ending",
    );

    await viewTab(page, "Upcoming").click();
    await expect(page).toHaveURL("/memberships?view=upcoming");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(rowFor(page, "Uma Upcoming")).toBeVisible();

    await viewTab(page, "Expired").click();
    await expect(page).toHaveURL("/memberships?view=expired");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(rowFor(page, "Eve Expired")).toBeVisible();
  });

  test("busca solo por miembro dentro de la vista y lleva a su ficha", async ({
    page,
  }) => {
    await page.goto("/memberships?view=active");

    await page.getByLabel("Search by member").fill("alice");
    await expect(page).toHaveURL("/memberships?view=active&q=alice");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    // Los conteos de las pestañas respetan la búsqueda.
    await expect(viewTab(page, "All")).toHaveText("All1");

    // El nombre de un plan ya no coincide: la búsqueda es solo por miembro.
    await page.getByLabel("Search by member").fill("annual");
    await expect(page).toHaveURL("/memberships?view=active&q=annual");
    await expect(page.getByText("No memberships here")).toBeVisible();

    await page.getByLabel("Search by member").fill("alice");
    await expect(page).toHaveURL("/memberships?view=active&q=alice");
    await page.getByRole("link", { name: "Alice Active" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Alice Active" }),
    ).toBeVisible();
  });

  test("ordena por columna, ascendente y descendente", async ({ page }) => {
    await page.goto("/memberships");
    const paidColumn = () =>
      page
        .locator("tbody tr")
        .evaluateAll((rows) =>
          rows.map((row) => row.querySelectorAll("td")[4]?.textContent),
        );

    await sortLink(page, "Paid").click();
    await expect(page).toHaveURL("/memberships?sort=paid&dir=asc");
    await expect(
      page.getByRole("columnheader", { name: /^Paid/ }),
    ).toHaveAttribute("aria-sort", "ascending");
    expect(await paidColumn()).toEqual([
      "$25.00",
      "$30.00",
      "$35.00",
      "$300.00",
    ]);

    await sortLink(page, "Paid").click();
    await expect(page).toHaveURL("/memberships?sort=paid&dir=desc");
    await expect(
      page.getByRole("columnheader", { name: /^Paid/ }),
    ).toHaveAttribute("aria-sort", "descending");
    expect(await paidColumn()).toEqual([
      "$300.00",
      "$35.00",
      "$30.00",
      "$25.00",
    ]);

    await sortLink(page, "Member").click();
    await expect(page.locator("tbody tr").first()).toContainText(
      "Alice Active",
    );
  });

  test("filtra por plan, fecha de fin y monto, y limpia los filtros", async ({
    page,
  }) => {
    await page.goto("/memberships");

    await test.step("plan", async () => {
      await page.getByRole("button", { name: "Filter by plan" }).click();
      await page.getByRole("menuitemcheckbox", { name: "Annual" }).click();
      await expect(page).toHaveURL(/plan=c/);
      await page.keyboard.press("Escape");
      await expect(page.locator("tbody tr")).toHaveCount(1);
      await expect(rowFor(page, "Uma Upcoming")).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Filter by plan (active)" }),
      ).toBeVisible();
      await page.getByRole("link", { name: "Clear column filters" }).click();
      await expect(page).toHaveURL("/memberships");
      await expect(page.locator("tbody tr")).toHaveCount(4);
    });

    await test.step("fecha de fin (próximos 30 días)", async () => {
      await page.getByRole("button", { name: "Filter by end date" }).click();
      await page.getByLabel("From", { exact: true }).fill(today);
      await page.getByLabel("To", { exact: true }).fill(addDays(today, 30));
      await page.getByRole("button", { name: "Apply" }).click();
      await expect(page).toHaveURL(/endFrom=.*endTo=/);
      await expect(page.locator("tbody tr")).toHaveCount(2);
      await expect(rowFor(page, "Alice Active")).toBeVisible();
      await expect(rowFor(page, "Ethan Ending")).toBeVisible();
    });

    await test.step("monto pagado, combinado con la fecha", async () => {
      await page.getByRole("button", { name: /Filter by amount paid/ }).click();
      await page.getByLabel("Min ($)").fill("30");
      await page.getByRole("button", { name: "Apply" }).click();
      await expect(page).toHaveURL(/minPaid=30/);
      await expect(page.locator("tbody tr")).toHaveCount(1);
      await expect(rowFor(page, "Alice Active")).toBeVisible();
      // Las pestañas cuentan con los filtros aplicados.
      await expect(viewTab(page, "All")).toHaveText("All1");
    });
  });
});
