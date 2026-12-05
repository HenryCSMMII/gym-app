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
  const planId = await insertPlan({
    name: "Monthly",
    priceCents: 3500,
    durationDays: 30,
  });

  const cases = [
    { name: "Alice Active", start: -5, end: 24 },
    { name: "Ethan Ending", start: -27, end: 2 },
    { name: "Uma Upcoming", start: 5, end: 34 },
    { name: "Eve Expired", start: -40, end: -11 },
  ];
  for (const { name, start, end } of cases) {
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
      pricePaidCents: 3500,
    });
  }
});

function rowFor(page: Page, memberName: string) {
  return page.locator("tbody tr").filter({ hasText: memberName });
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

  test("busca por miembro dentro de la vista y lleva a su ficha", async ({
    page,
  }) => {
    await page.goto("/memberships?view=active");

    await page.getByLabel("Search memberships").fill("alice");
    await expect(page).toHaveURL("/memberships?view=active&q=alice");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    // Los conteos de las pestañas respetan la búsqueda.
    await expect(viewTab(page, "All")).toHaveText("All1");

    await page.getByRole("link", { name: "Alice Active" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Alice Active" }),
    ).toBeVisible();
  });
});
