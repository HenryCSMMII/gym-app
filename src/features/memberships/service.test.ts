import { beforeEach, describe, expect, it, vi } from "vitest";

import * as repository from "./repository";
import type { MembershipRecord, PlanOption } from "./repository";
import {
  assignMembership,
  getMembershipsOverview,
  getMembershipStats,
  getRenewalLists,
  listMemberships,
} from "./service";

// El service se testea sin base de datos: reemplazamos el repository por mocks.
vi.mock("./repository", () => ({
  findMembershipsByMemberId: vi.fn(),
  findMemberSummary: vi.fn(),
  findPlanOption: vi.fn(),
  findActivePlanOptions: vi.fn(),
  hasOverlappingMembership: vi.fn(),
  insertMembership: vi.fn(),
  findMembershipsPage: vi.fn(),
  countMembershipsByView: vi.fn(),
  findAllPlanOptions: vi.fn(),
  countMembersWithActiveMembership: vi.fn(),
  countActiveMembers: vi.fn(),
  sumPricePaidSoldBetween: vi.fn(),
  findUnrenewedMembershipsEndingBetween: vi.fn(),
}));

const repo = vi.mocked(repository);

const monthly: PlanOption = {
  id: "plan_monthly",
  name: "Monthly",
  priceCents: 3500,
  durationDays: 30,
  isActive: true,
};
const activeMember = { fullName: "Ana Pérez", status: "ACTIVE" as const };
const input = {
  planId: monthly.id,
  startDate: "2026-12-04",
  pricePaidCents: 3000,
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("assignMembership", () => {
  it("calcula la fecha de fin y guarda el precio pagado (no el del plan)", async () => {
    repo.findMemberSummary.mockResolvedValue(activeMember);
    repo.findPlanOption.mockResolvedValue(monthly);
    repo.hasOverlappingMembership.mockResolvedValue(false);

    const result = await assignMembership("member_1", input);

    expect(result).toEqual({
      ok: true,
      data: { planName: "Monthly", endDate: "2027-01-02" },
    });
    expect(repo.insertMembership).toHaveBeenCalledWith({
      memberId: "member_1",
      planId: monthly.id,
      startDate: "2026-12-04",
      endDate: "2027-01-02",
      pricePaidCents: 3000,
    });
  });

  it.each([
    ["MEMBER_NOT_FOUND", null, monthly],
    [
      "MEMBER_INACTIVE",
      { ...activeMember, status: "INACTIVE" as const },
      monthly,
    ],
    ["PLAN_NOT_FOUND", activeMember, null],
    ["PLAN_INACTIVE", activeMember, { ...monthly, isActive: false }],
  ])("rechaza con %s", async (error, member, plan) => {
    repo.findMemberSummary.mockResolvedValue(member);
    repo.findPlanOption.mockResolvedValue(plan);

    await expect(assignMembership("member_1", input)).resolves.toEqual({
      ok: false,
      error,
    });
    expect(repo.insertMembership).not.toHaveBeenCalled();
  });

  it("rechaza fechas que se solapan con otra membresía", async () => {
    repo.findMemberSummary.mockResolvedValue(activeMember);
    repo.findPlanOption.mockResolvedValue(monthly);
    repo.hasOverlappingMembership.mockResolvedValue(true);

    await expect(assignMembership("member_1", input)).resolves.toEqual({
      ok: false,
      error: "OVERLAPS",
    });
    expect(repo.hasOverlappingMembership).toHaveBeenCalledWith(
      "member_1",
      "2026-12-04",
      "2027-01-02",
    );
    expect(repo.insertMembership).not.toHaveBeenCalled();
  });
});

describe("getMembershipsOverview", () => {
  const record = (
    id: string,
    startDate: string,
    endDate: string,
    pricePaidCents: number,
  ): MembershipRecord => ({
    id,
    planId: monthly.id,
    planName: "Monthly",
    startDate,
    endDate,
    pricePaidCents,
  });

  it("calcula estados, total pagado e inicio sugerido", async () => {
    repo.findMemberSummary.mockResolvedValue(activeMember);
    repo.findActivePlanOptions.mockResolvedValue([monthly]);
    repo.findMembershipsByMemberId.mockResolvedValue([
      record("m2", "2026-11-10", "2026-12-09", 3500),
      record("m1", "2026-10-11", "2026-11-09", 2500),
    ]);

    const result = await getMembershipsOverview("member_1", "2026-12-04");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.memberName).toBe("Ana Pérez");
    expect(result.data.memberships.map((m) => m.status)).toEqual([
      "EXPIRING",
      "EXPIRED",
    ]);
    expect(result.data.totalPaidCents).toBe(6000);
    expect(result.data.suggestedStartDate).toBe("2026-12-10");
  });

  it("devuelve MEMBER_NOT_FOUND si el miembro no existe", async () => {
    repo.findMemberSummary.mockResolvedValue(null);

    await expect(
      getMembershipsOverview("missing", "2026-12-04"),
    ).resolves.toEqual({ ok: false, error: "MEMBER_NOT_FOUND" });
  });
});

describe("listMemberships", () => {
  const baseQuery = {
    view: "active" as const,
    q: "ana",
    page: 3,
    plan: [] as string[],
    dir: "asc" as const,
  };

  it("pagina de a 15, aplica filtros (dólares → centavos) y orden, y calcula estados", async () => {
    repo.findMembershipsPage.mockResolvedValue({
      rows: [
        {
          id: "m1",
          planId: monthly.id,
          planName: "Monthly",
          memberId: "member_1",
          memberName: "Ana Pérez",
          startDate: "2026-12-10",
          endDate: "2027-01-08",
          pricePaidCents: 3500,
        },
      ],
      total: 31,
    });
    repo.countMembershipsByView.mockResolvedValue({
      all: 40,
      active: 31,
      upcoming: 1,
      expired: 8,
    });
    repo.findAllPlanOptions.mockResolvedValue([monthly]);

    const page = await listMemberships(
      {
        ...baseQuery,
        plan: [monthly.id],
        endFrom: "2026-12-01",
        endTo: "2026-12-31",
        minPaid: 19.99,
        sort: "paid",
        dir: "desc",
      },
      "2026-12-04",
    );

    const filters = {
      memberText: "ana",
      planIds: [monthly.id],
      startFrom: undefined,
      startTo: undefined,
      endFrom: "2026-12-01",
      endTo: "2026-12-31",
      minPaidCents: 1999,
      maxPaidCents: undefined,
    };
    expect(repo.findMembershipsPage).toHaveBeenCalledWith({
      view: "active",
      filters,
      sort: { field: "paid", dir: "desc" },
      today: "2026-12-04",
      skip: 30,
      take: 15,
    });
    // Los conteos de las pestañas respetan búsqueda y filtros.
    expect(repo.countMembershipsByView).toHaveBeenCalledWith(
      filters,
      "2026-12-04",
    );
    expect(page.pageCount).toBe(3);
    expect(page.planOptions).toEqual([monthly]);
    expect(page.items[0]).toMatchObject({ status: "UPCOMING", daysLeft: 35 });
  });

  it("sin columna elegida, deja el orden por defecto de la vista", async () => {
    repo.findMembershipsPage.mockResolvedValue({ rows: [], total: 0 });
    repo.countMembershipsByView.mockResolvedValue({
      all: 0,
      active: 0,
      upcoming: 0,
      expired: 0,
    });
    repo.findAllPlanOptions.mockResolvedValue([]);

    await listMemberships({ ...baseQuery, page: 1 }, "2026-12-04");

    expect(repo.findMembershipsPage).toHaveBeenCalledWith(
      expect.objectContaining({ sort: undefined, skip: 0 }),
    );
  });
});

describe("getMembershipStats", () => {
  it("suma ingresos con los límites del mes en la zona del gimnasio", async () => {
    repo.countMembersWithActiveMembership.mockResolvedValue(4);
    repo.countActiveMembers.mockResolvedValue(6);
    repo.findUnrenewedMembershipsEndingBetween.mockResolvedValue([]);
    repo.sumPricePaidSoldBetween
      .mockResolvedValueOnce(12000) // este mes
      .mockResolvedValueOnce(9000); // mes anterior

    const stats = await getMembershipStats("2026-12-04", "America/Lima");

    // Diciembre en Lima (UTC-5) va de 05:00 UTC del 1/12 a 05:00 UTC del 1/1.
    expect(repo.sumPricePaidSoldBetween).toHaveBeenNthCalledWith(
      1,
      new Date("2026-12-01T05:00:00Z"),
      new Date("2027-01-01T05:00:00Z"),
    );
    expect(repo.sumPricePaidSoldBetween).toHaveBeenNthCalledWith(
      2,
      new Date("2026-11-01T05:00:00Z"),
      new Date("2026-12-01T05:00:00Z"),
    );
    expect(repo.findUnrenewedMembershipsEndingBetween).toHaveBeenCalledWith(
      "2026-12-04",
      "2026-12-11",
    );
    expect(stats).toEqual({
      membersWithActiveMembership: 4,
      activeMembers: 6,
      endingThisWeek: 0,
      revenueThisMonthCents: 12000,
      revenueLastMonthCents: 9000,
      lastMonth: "2026-11-01",
    });
  });
});

describe("getRenewalLists", () => {
  const candidate = (id: string, endDate: string) => ({
    id,
    memberId: `member_${id}`,
    memberName: "Ana Pérez",
    email: "ana@example.com",
    phone: null,
    planName: "Monthly",
    endDate,
  });

  it("busca los próximos 7 días y los últimos 30, con días restantes", async () => {
    repo.findUnrenewedMembershipsEndingBetween
      .mockResolvedValueOnce([candidate("a", "2026-12-06")])
      .mockResolvedValueOnce([
        candidate("b", "2026-11-10"),
        candidate("c", "2026-12-01"),
      ]);

    const { endingSoon, lapsed } = await getRenewalLists("2026-12-04");

    expect(repo.findUnrenewedMembershipsEndingBetween).toHaveBeenNthCalledWith(
      1,
      "2026-12-04",
      "2026-12-11",
    );
    expect(repo.findUnrenewedMembershipsEndingBetween).toHaveBeenNthCalledWith(
      2,
      "2026-11-04",
      "2026-12-03",
    );
    expect(endingSoon.map((item) => item.daysLeft)).toEqual([2]);
    // El que venció más recientemente, primero.
    expect(lapsed.map((item) => [item.id, item.daysLeft])).toEqual([
      ["c", -3],
      ["b", -24],
    ]);
  });
});
