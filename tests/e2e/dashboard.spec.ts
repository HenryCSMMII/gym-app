import { expect, test } from "@playwright/test";

test.describe("Dashboard", () => {
  test("abre el dashboard y muestra su título", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveTitle("Dashboard · Gym App");
    await expect(
      page.getByRole("heading", { level: 1, name: "Dashboard" }),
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
