import { beforeEach, describe, expect, it, vi } from "vitest";

import * as repository from "./repository";
import type { MemberAtDesk } from "./repository";
import {
  checkIn,
  dayBounds,
  getCheckInStats,
  getMemberVisits,
  searchMembersAtDesk,
} from "./service";

// El service se testea sin base de datos: reemplazamos el repository por mocks.
vi.mock("./repository", () => ({
  searchMembersAtDesk: vi.fn(),
  findMemberAtDesk: vi.fn(),
  insertCheckIn: vi.fn(),
  findCheckInsBetween: vi.fn(),
  countCheckInsBetween: vi.fn(),
  findMemberVisits: vi.fn(),
}));

const repo = vi.mocked(repository);
const TZ = "America/Lima"; // UTC-5, sin horario de verano
const TODAY = "2026-12-04";
const ACTOR = "user_reception";

function member(overrides: Partial<MemberAtDesk> = {}): MemberAtDesk {
  return {
    id: "member_1",
    name: "Ana Pérez",
    email: "ana@example.com",
    isActive: true,
    currentMembership: { planName: "Monthly", endDate: "2026-12-10" },
    checkedInTodayAt: null,
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("dayBounds", () => {
  it("usa el día del gimnasio, no el del servidor (UTC)", () => {
    expect(dayBounds(TODAY, TZ)).toEqual({
      start: new Date("2026-12-04T05:00:00Z"),
      end: new Date("2026-12-05T05:00:00Z"),
    });
  });
});

describe("checkIn", () => {
  it("registra la entrada y cuenta los días que le quedan", async () => {
    repo.findMemberAtDesk.mockResolvedValue(member());
    const at = new Date("2026-12-04T12:15:00Z");
    repo.insertCheckIn.mockResolvedValue({ checkedInAt: at });

    expect(await checkIn("member_1", ACTOR, TODAY, TZ)).toEqual({
      ok: true,
      data: {
        memberName: "Ana Pérez",
        checkedInAt: at,
        planName: "Monthly",
        daysLeft: 6,
      },
    });
    expect(repo.insertCheckIn).toHaveBeenCalledWith("member_1", ACTOR);
    // Busca la entrada de hoy desde el inicio del día en Lima.
    expect(repo.findMemberAtDesk).toHaveBeenCalledWith(
      "member_1",
      TODAY,
      new Date("2026-12-04T05:00:00Z"),
    );
  });

  it("bloquea a un miembro sin membresía vigente", async () => {
    repo.findMemberAtDesk.mockResolvedValue(
      member({ currentMembership: null }),
    );

    expect(await checkIn("member_1", ACTOR, TODAY, TZ)).toEqual({
      ok: false,
      error: "NO_ACTIVE_MEMBERSHIP",
    });
    expect(repo.insertCheckIn).not.toHaveBeenCalled();
  });

  it("bloquea a un miembro inactivo aunque tenga membresía", async () => {
    repo.findMemberAtDesk.mockResolvedValue(member({ isActive: false }));

    expect(await checkIn("member_1", ACTOR, TODAY, TZ)).toEqual({
      ok: false,
      error: "MEMBER_INACTIVE",
    });
  });

  it("una entrada por día: informa la hora de la primera", async () => {
    const first = new Date("2026-12-04T12:15:00Z");
    repo.findMemberAtDesk.mockResolvedValue(
      member({ checkedInTodayAt: first }),
    );

    expect(await checkIn("member_1", ACTOR, TODAY, TZ)).toEqual({
      ok: false,
      error: "ALREADY_CHECKED_IN",
      checkedInAt: first,
    });
    expect(repo.insertCheckIn).not.toHaveBeenCalled();
  });

  it("devuelve NOT_FOUND si el miembro no existe", async () => {
    repo.findMemberAtDesk.mockResolvedValue(null);

    expect(await checkIn("missing", ACTOR, TODAY, TZ)).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
  });
});

describe("searchMembersAtDesk", () => {
  it("sin texto no busca", async () => {
    expect(await searchMembersAtDesk("  ", TODAY, TZ)).toEqual([]);
    expect(repo.searchMembersAtDesk).not.toHaveBeenCalled();
  });
});

describe("getCheckInStats", () => {
  it("cuenta hoy y ayer con los límites del día en la zona del gimnasio", async () => {
    repo.countCheckInsBetween
      .mockResolvedValueOnce(12)
      .mockResolvedValueOnce(9);

    expect(await getCheckInStats(TODAY, TZ)).toEqual({
      today: 12,
      yesterday: 9,
    });
    expect(repo.countCheckInsBetween).toHaveBeenNthCalledWith(
      1,
      new Date("2026-12-04T05:00:00Z"),
      new Date("2026-12-05T05:00:00Z"),
    );
    expect(repo.countCheckInsBetween).toHaveBeenNthCalledWith(
      2,
      new Date("2026-12-03T05:00:00Z"),
      new Date("2026-12-04T05:00:00Z"),
    );
  });
});

describe("getMemberVisits", () => {
  it("cuenta las visitas desde el inicio del mes (zona del gimnasio)", async () => {
    repo.findMemberVisits.mockResolvedValue({ recent: [], countSince: 0 });

    await getMemberVisits("member_1", TODAY, TZ);

    expect(repo.findMemberVisits).toHaveBeenCalledWith(
      "member_1",
      new Date("2026-12-01T05:00:00Z"),
      10,
    );
  });
});
