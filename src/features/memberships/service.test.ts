import { beforeEach, describe, expect, it, vi } from "vitest";

import * as repository from "./repository";
import type { MembershipRecord, PlanOption } from "./repository";
import {
  assignMembership,
  getMembershipsOverview,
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
  it("pagina de a 15, pasa vista/búsqueda/hoy y calcula el estado de cada fila", async () => {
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

    const page = await listMemberships(
      { view: "active", q: "ana", page: 3 },
      "2026-12-04",
    );

    expect(repo.findMembershipsPage).toHaveBeenCalledWith({
      view: "active",
      text: "ana",
      today: "2026-12-04",
      skip: 30,
      take: 15,
    });
    expect(repo.countMembershipsByView).toHaveBeenCalledWith(
      "ana",
      "2026-12-04",
    );
    expect(page.pageCount).toBe(3);
    expect(page.counts.expired).toBe(8);
    expect(page.items[0]).toMatchObject({ status: "UPCOMING", daysLeft: 35 });
  });
});
