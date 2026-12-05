import { beforeEach, describe, expect, it, vi } from "vitest";

import * as repository from "./repository";
import {
  adjacentMonths,
  buildExport,
  daysElapsed,
  exportFilename,
  getMonthlyReport,
  resolveMonth,
} from "./service";

// El service se testea sin base de datos: reemplazamos el repository por mocks.
vi.mock("./repository", () => ({
  sumPaymentsByMethod: vi.fn(),
  countVoidedPayments: vi.fn(),
  countMembersJoined: vi.fn(),
  countMembershipsSold: vi.fn(),
  findCheckInTimes: vi.fn(),
  findOutstandingBalances: vi.fn(),
  findMembersForExport: vi.fn(),
  findMembershipsForExport: vi.fn(),
  findPaymentsForExport: vi.fn(),
  findCheckInsForExport: vi.fn(),
}));

const repo = vi.mocked(repository);
const TZ = "America/Lima"; // UTC-5
const BOM = "﻿";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("meses", () => {
  it("sin mes pedido usa el mes en curso", () => {
    expect(resolveMonth(undefined, "2026-12-04")).toBe("2026-12");
    expect(resolveMonth("2026-10", "2026-12-04")).toBe("2026-10");
  });

  it("navega entre años", () => {
    expect(adjacentMonths("2026-01")).toEqual({
      previous: "2025-12",
      next: "2026-02",
    });
  });

  it("cuenta los días transcurridos para el promedio", () => {
    expect(daysElapsed("2026-12", "2026-12-04")).toBe(4); // mes en curso
    expect(daysElapsed("2026-11", "2026-12-04")).toBe(30); // mes pasado
    expect(daysElapsed("2027-01", "2026-12-04")).toBe(0); // mes futuro
  });
});

describe("getMonthlyReport", () => {
  it("usa el mes del gimnasio y completa métodos y días sin datos", async () => {
    repo.sumPaymentsByMethod.mockResolvedValue([
      { method: "CARD", totalCents: 7000, count: 2 },
      { method: "CASH", totalCents: 3500, count: 1 },
    ]);
    repo.countVoidedPayments.mockResolvedValue(1);
    repo.countMembersJoined.mockResolvedValue(3);
    repo.countMembershipsSold.mockResolvedValue({ sold: 4, renewals: 1 });
    repo.findCheckInTimes.mockResolvedValue([
      new Date("2026-12-01T12:00:00Z"), // martes 1/12 en Lima
      new Date("2026-12-02T13:00:00Z"), // miércoles
      // Sábado 5/12 03:00 UTC = viernes 4/12 22:00 en Lima.
      new Date("2026-12-05T03:00:00Z"),
    ]);

    const report = await getMonthlyReport("2026-12", "2026-12-04", TZ);

    const range = {
      from: new Date("2026-12-01T05:00:00Z"),
      to: new Date("2027-01-01T05:00:00Z"),
    };
    expect(repo.sumPaymentsByMethod).toHaveBeenCalledWith(range);
    expect(repo.findCheckInTimes).toHaveBeenCalledWith(range);
    expect(report.revenue).toEqual({
      totalCents: 10500,
      byMethod: [
        { method: "CASH", totalCents: 3500, count: 1 },
        { method: "CARD", totalCents: 7000, count: 2 },
        { method: "TRANSFER", totalCents: 0, count: 0 },
        { method: "OTHER", totalCents: 0, count: 0 },
      ],
      voidedCount: 1,
    });
    expect(report.activity).toEqual({
      newMembers: 3,
      membershipsSold: 4,
      renewals: 1,
    });
    expect(report.attendance.total).toBe(3);
    expect(report.attendance.averagePerDay).toBe(0.8); // 3 visitas / 4 días
    expect(report.attendance.byWeekday).toEqual([
      { day: "Mon", count: 0 },
      { day: "Tue", count: 1 },
      { day: "Wed", count: 1 },
      { day: "Thu", count: 0 },
      { day: "Fri", count: 1 },
      { day: "Sat", count: 0 },
      { day: "Sun", count: 0 },
    ]);
  });
});

describe("exportaciones", () => {
  it("nombra el archivo según el rango", () => {
    expect(exportFilename({ dataset: "members" })).toBe("members.csv");
    expect(
      exportFilename({
        dataset: "payments",
        from: "2026-12-01",
        to: "2026-12-31",
      }),
    ).toBe("payments_2026-12-01_2026-12-31.csv");
  });

  it("pagos: rango inclusive en días del gimnasio, montos y horas locales", async () => {
    repo.findPaymentsForExport.mockResolvedValue([
      {
        receiptNumber: 7,
        paidAt: new Date("2026-12-04T12:15:00Z"),
        amountCents: 3550,
        method: "CARD",
        note: null,
        voidedAt: null,
        voidReason: null,
        recordedBy: { name: "Sam Staff" },
        membership: {
          plan: { name: "Monthly" },
          member: {
            firstName: "Ana",
            lastName: "Pérez",
            email: "ana@example.com",
          },
        },
      },
    ]);

    const { filename, csv } = await buildExport(
      { dataset: "payments", from: "2026-12-01", to: "2026-12-31" },
      TZ,
    );

    expect(repo.findPaymentsForExport).toHaveBeenCalledWith({
      from: new Date("2026-12-01T05:00:00Z"),
      to: new Date("2027-01-01T05:00:00Z"),
    });
    expect(filename).toBe("payments_2026-12-01_2026-12-31.csv");
    expect(csv).toBe(
      `${BOM}Receipt,Date,Time,Member,Email,Plan,Method,Amount,Status,Void reason,Recorded by,Note\r\n` +
        `7,2026-12-04,07:15,Ana Pérez,ana@example.com,Monthly,Card,35.50,Valid,,Sam Staff,\r\n`,
    );
  });

  it("miembros: siempre la lista completa", async () => {
    repo.findMembersForExport.mockResolvedValue([
      {
        firstName: "Ana",
        lastName: "Pérez",
        email: "ana@example.com",
        phone: null,
        status: "ACTIVE",
        createdAt: new Date("2026-12-01T03:00:00Z"), // 30/11 22:00 en Lima
      },
    ]);

    const { csv } = await buildExport({ dataset: "members" }, TZ);

    expect(csv.split("\r\n")[1]).toBe(
      "Ana,Pérez,ana@example.com,,Active,2026-11-30",
    );
  });
});
