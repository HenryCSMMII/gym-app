import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { addDays, addMonths, todayInTimeZone } from "../../src/lib/dates";
import {
  insertCheckIn,
  insertMember,
  insertMembership,
  insertPlan,
  resetDatabase,
} from "./db";
import { E2E_USERS } from "./users";

test.describe.configure({ mode: "serial" });

const today = todayInTimeZone(process.env.APP_TIME_ZONE ?? "UTC");
const month = today.slice(0, 7);

test.beforeAll(async () => {
  await resetDatabase();
  const monthly = await insertPlan({
    name: "Monthly",
    priceCents: 3500,
    durationDays: 30,
  });
  const membership = (
    memberId: string,
    method: "CASH" | "CARD",
    cancelReason?: string,
  ) =>
    insertMembership({
      memberId,
      planId: monthly,
      startDate: today,
      endDate: addDays(today, 29),
      priceCents: 3500,
      method,
      cancelReason,
    });

  // Ana pagó en efectivo y vino hoy.
  const ana = await insertMember({
    firstName: "Ana",
    lastName: "Cash",
    email: "ana@example.com",
  });
  await membership(ana, "CASH");
  await insertCheckIn(ana);

  // Bruno: primero se registró mal (cancelada, pago anulado) y luego con tarjeta.
  const bruno = await insertMember({
    firstName: "Bruno",
    lastName: "Card",
    email: "bruno@example.com",
  });
  await membership(bruno, "CASH", "Wrong payment method");
  await membership(bruno, "CARD");
});

test.describe("Reports", () => {
  test("resume el mes: cobros por método, movimiento y asistencia", async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Reports" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Reports", level: 1 }),
    ).toBeVisible();

    const summary = page.getByRole("region", { name: "Month summary" });
    // La cancelada no cuenta: ni en lo cobrado ni en lo vendido.
    await expect(summary).toContainText("Collected$70.00");
    await expect(summary).toContainText("1 cancelled membership not counted");
    await expect(summary).toContainText("New members2");
    await expect(summary).toContainText("Memberships sold2");
    await expect(summary).toContainText("Check-ins1");

    const byMethod = page.getByRole("table", {
      name: "Collected by payment method",
    });
    await expect(byMethod.getByRole("row", { name: /^Cash/ })).toContainText(
      "$35.00",
    );
    await expect(byMethod.getByRole("row", { name: /^Card/ })).toContainText(
      "$35.00",
    );
    await expect(page.getByText(/balance/i)).toHaveCount(0);
  });

  test("navega al mes anterior y vuelve", async ({ page }) => {
    await page.goto("/reports");
    await page.getByRole("link", { name: /^Previous month/ }).click();
    await expect(page).toHaveURL(/month=\d{4}-\d{2}/);
    await expect(
      page.getByRole("region", { name: "Month summary" }),
    ).toContainText("Collected$0.00");

    await page.getByRole("link", { name: /^Next month/ }).click();
    await expect(page).toHaveURL(`/reports?month=${month}`);
    // No se puede ir a un mes futuro.
    await expect(
      page.getByRole("button", { name: "Next month" }),
    ).toBeDisabled();
  });

  test("descarga los pagos del mes en CSV", async ({ page }) => {
    await page.goto("/reports");
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: "Payments" }).click();
    const file = await download;

    const lastDay = addDays(addMonths(`${month}-01`, 1), -1);
    expect(file.suggestedFilename()).toBe(
      `payments_${month}-01_${lastDay}.csv`,
    );
    const csv = await readFile(await file.path(), "utf8");
    const lines = csv.replace(/^﻿/, "").trim().split("\r\n");
    expect(lines[0]).toBe(
      "Receipt,Date,Time,Member,Email,Plan,Method,Amount,Status,Void reason,Recorded by,Note",
    );
    // 3 pagos: el anulado también se exporta, marcado como Void.
    expect(lines).toHaveLength(4);
    expect(csv).toContain("Ana Cash,ana@example.com,Monthly,Cash,35.00,Valid");
    expect(csv).toContain(
      "Bruno Card,bruno@example.com,Monthly,Cash,35.00,Void,Wrong payment method",
    );
    expect(csv).toContain(
      "Bruno Card,bruno@example.com,Monthly,Card,35.00,Valid",
    );
  });

  test("el endpoint valida sesión y parámetros", async ({
    page,
    playwright,
  }) => {
    // Sin sesión: storageState vacío explícito (si no, hereda el del proyecto).
    const anonymous = await playwright.request.newContext({
      baseURL: test.info().project.use.baseURL,
      storageState: { cookies: [], origins: [] },
    });
    const unauthorized = await anonymous.get("/api/export/payments");
    expect(unauthorized.status()).toBe(401);
    await anonymous.dispose();

    const invalid = await page.request.get("/api/export/passwords");
    expect(invalid.status()).toBe(400);

    const members = await page.request.get("/api/export/members");
    expect(members.status()).toBe(200);
    expect(members.headers()["content-type"]).toContain("text/csv");
    expect(await members.text()).toContain("Bruno,Card,bruno@example.com");
  });

  test("recepción también ve los reportes", async ({ browser }) => {
    const context = await browser.newContext({
      baseURL: test.info().project.use.baseURL,
      storageState: E2E_USERS.staff.storageState,
    });
    const page = await context.newPage();
    await page.goto("/reports");
    await expect(
      page.getByRole("region", { name: "Month summary" }),
    ).toContainText("Collected$70.00");
    await context.close();
  });
});
