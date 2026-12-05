import { beforeEach, describe, expect, it, vi } from "vitest";

import * as repository from "./repository";
import type { MembershipRecord, PlanOption } from "./repository";
import {
  assignMembership,
  cancelMembership,
  getMembershipsOverview,
  getMembershipStats,
  getRenewalLists,
  listMemberships,
} from "./service";

// El service se testea sin base de datos: reemplazamos el repository por mocks.
vi.mock("./repository", () => ({
  findMembershipsByMemberId: vi.fn(),
  findMembershipForCancel: vi.fn(),
  markMembershipCancelled: vi.fn(),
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
  sumPaymentsReceivedBetween: vi.fn(),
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
  priceCents: 3000,
  method: "CARD" as const,
};
const ACTOR = "user_reception";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("assignMembership", () => {
  it("calcula la fecha de fin y cobra el precio completo (no el del plan)", async () => {
    repo.findMemberSummary.mockResolvedValue(activeMember);
    repo.findPlanOption.mockResolvedValue(monthly);
    repo.hasOverlappingMembership.mockResolvedValue(false);
    repo.insertMembership.mockResolvedValue({ paymentId: "pay_1" });

    const result = await assignMembership("member_1", input, ACTOR);

    expect(result).toEqual({
      ok: true,
      data: { planName: "Monthly", endDate: "2027-01-02", paymentId: "pay_1" },
    });
    expect(repo.insertMembership).toHaveBeenCalledWith({
      memberId: "member_1",
      planId: monthly.id,
      startDate: "2026-12-04",
      endDate: "2027-01-02",
      priceCents: 3000,
      payment: { amountCents: 3000, method: "CARD", recordedById: ACTOR },
      actorId: ACTOR,
    });
  });

  it("con precio 0 (cortesía) no registra un pago", async () => {
    repo.findMemberSummary.mockResolvedValue(activeMember);
    repo.findPlanOption.mockResolvedValue(monthly);
    repo.hasOverlappingMembership.mockResolvedValue(false);
    repo.insertMembership.mockResolvedValue({ paymentId: null });

    await assignMembership("member_1", { ...input, priceCents: 0 }, ACTOR);

    expect(repo.insertMembership).toHaveBeenCalledWith(
      expect.objectContaining({ priceCents: 0, payment: undefined }),
    );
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

    await expect(assignMembership("member_1", input, ACTOR)).resolves.toEqual({
      ok: false,
      error,
    });
    expect(repo.insertMembership).not.toHaveBeenCalled();
  });

  it("rechaza fechas que se solapan con otra membresía", async () => {
    repo.findMemberSummary.mockResolvedValue(activeMember);
    repo.findPlanOption.mockResolvedValue(monthly);
    repo.hasOverlappingMembership.mockResolvedValue(true);

    await expect(assignMembership("member_1", input, ACTOR)).resolves.toEqual({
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
    priceCents: number,
    cancelled = false,
  ): MembershipRecord => ({
    id,
    planId: monthly.id,
    planName: "Monthly",
    startDate,
    endDate,
    priceCents,
    paymentMethod: priceCents > 0 ? "CASH" : null,
    cancelled,
    cancelReason: cancelled ? "Wrong method" : null,
  });

  it("calcula estados, total pagado e inicio sugerido", async () => {
    repo.findMemberSummary.mockResolvedValue(activeMember);
    repo.findActivePlanOptions.mockResolvedValue([monthly]);
    repo.findMembershipsByMemberId.mockResolvedValue([
      // Cancelada por error: no suma ni cuenta para el inicio sugerido.
      record("m3", "2026-12-10", "2027-01-08", 3500, true),
      record("m2", "2026-11-10", "2026-12-09", 3500),
      record("m1", "2026-10-11", "2026-11-09", 2500),
    ]);

    const result = await getMembershipsOverview("member_1", "2026-12-04");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.memberName).toBe("Ana Pérez");
    expect(result.data.memberships.map((m) => m.status)).toEqual([
      "CANCELLED",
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
          priceCents: 3500,
          paymentMethod: "CARD",
          cancelled: false,
          cancelReason: null,
        },
      ],
      total: 31,
    });
    repo.countMembershipsByView.mockResolvedValue({
      all: 40,
      active: 31,
      upcoming: 1,
      expired: 8,
      cancelled: 2,
    });
    repo.findAllPlanOptions.mockResolvedValue([monthly]);

    const page = await listMemberships(
      {
        ...baseQuery,
        plan: [monthly.id],
        endFrom: "2026-12-01",
        endTo: "2026-12-31",
        minPrice: 19.99,
        sort: "price",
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
      minPriceCents: 1999,
      maxPriceCents: undefined,
    };
    expect(repo.findMembershipsPage).toHaveBeenCalledWith({
      view: "active",
      filters,
      sort: { field: "price", dir: "desc" },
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
      cancelled: 0,
    });
    repo.findAllPlanOptions.mockResolvedValue([]);

    await listMemberships({ ...baseQuery, page: 1 }, "2026-12-04");

    expect(repo.findMembershipsPage).toHaveBeenCalledWith(
      expect.objectContaining({ sort: undefined, skip: 0 }),
    );
  });
});

describe("getMembershipStats", () => {
  it("suma lo cobrado con los límites del mes en la zona del gimnasio", async () => {
    repo.countMembersWithActiveMembership.mockResolvedValue(4);
    repo.countActiveMembers.mockResolvedValue(6);
    repo.findUnrenewedMembershipsEndingBetween.mockResolvedValue([]);
    repo.sumPaymentsReceivedBetween
      .mockResolvedValueOnce(12000) // este mes
      .mockResolvedValueOnce(9000); // mes anterior

    const stats = await getMembershipStats("2026-12-04", "America/Lima");

    // Diciembre en Lima (UTC-5) va de 05:00 UTC del 1/12 a 05:00 UTC del 1/1.
    expect(repo.sumPaymentsReceivedBetween).toHaveBeenNthCalledWith(
      1,
      new Date("2026-12-01T05:00:00Z"),
      new Date("2027-01-01T05:00:00Z"),
    );
    expect(repo.sumPaymentsReceivedBetween).toHaveBeenNthCalledWith(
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

describe("cancelMembership", () => {
  it("cancela y anula su pago, guardando motivo y quién lo hizo", async () => {
    repo.findMembershipForCancel.mockResolvedValue({
      id: "ms_1",
      memberId: "member_1",
      planName: "Monthly",
      cancelled: false,
    });

    expect(await cancelMembership("ms_1", "Wrong method", "owner_1")).toEqual({
      ok: true,
      data: { planName: "Monthly", memberId: "member_1" },
    });
    expect(repo.markMembershipCancelled).toHaveBeenCalledWith(
      "ms_1",
      "Wrong method",
      "owner_1",
    );
  });

  it("no cancela dos veces", async () => {
    repo.findMembershipForCancel.mockResolvedValue({
      id: "ms_1",
      memberId: "member_1",
      planName: "Monthly",
      cancelled: true,
    });

    expect(await cancelMembership("ms_1", "Again", "owner_1")).toEqual({
      ok: false,
      error: "ALREADY_CANCELLED",
    });
    expect(repo.markMembershipCancelled).not.toHaveBeenCalled();
  });

  it("devuelve NOT_FOUND si no existe", async () => {
    repo.findMembershipForCancel.mockResolvedValue(null);

    expect(await cancelMembership("missing", "Reason", "owner_1")).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
  });
});
