import { describe, expect, it } from "vitest";

import { endDateFor, membershipStatus, suggestedStartDate } from "./rules";

const today = "2026-12-04";

describe("endDateFor", () => {
  it.each([
    ["2026-01-01", 30, "2026-01-30"],
    ["2026-01-01", 1, "2026-01-01"],
    ["2026-12-04", 365, "2027-12-03"],
    ["2028-02-01", 29, "2028-02-29"], // bisiesto
  ])("%s + %i días (inclusive) → %s", (start, days, end) => {
    expect(endDateFor(start, days)).toBe(end);
  });
});

describe("membershipStatus", () => {
  const status = (startDate: string, endDate: string) =>
    membershipStatus({ startDate, endDate }, today);

  it("UPCOMING si aún no empieza", () => {
    expect(status("2026-12-05", "2027-01-03")).toEqual({
      status: "UPCOMING",
      daysLeft: 30,
    });
  });

  it("ACTIVE si quedan más de 7 días", () => {
    expect(status("2026-11-24", "2026-12-23").status).toBe("ACTIVE");
    expect(status("2026-12-04", "2026-12-12").status).toBe("ACTIVE"); // 8 días
  });

  it("EXPIRING si termina en 7 días o menos (incluye hoy)", () => {
    expect(status("2026-11-10", "2026-12-11")).toEqual({
      status: "EXPIRING",
      daysLeft: 7,
    });
    expect(status("2026-11-05", "2026-12-04")).toEqual({
      status: "EXPIRING",
      daysLeft: 0,
    });
  });

  it("EXPIRED desde el día siguiente al fin", () => {
    expect(status("2026-11-04", "2026-12-03")).toEqual({
      status: "EXPIRED",
      daysLeft: -1,
    });
  });

  it("CANCELLED manda sobre las fechas", () => {
    expect(
      membershipStatus(
        { startDate: "2026-11-24", endDate: "2026-12-23", cancelled: true },
        today,
      ).status,
    ).toBe("CANCELLED");
  });
});

describe("suggestedStartDate", () => {
  it("hoy si no hay membresías", () => {
    expect(suggestedStartDate([], today)).toBe(today);
  });

  it("hoy si la última ya venció", () => {
    expect(suggestedStartDate([{ endDate: "2026-11-30" }], today)).toBe(today);
  });

  it("el día siguiente al fin de la última vigente (renovación sin cortes)", () => {
    expect(
      suggestedStartDate(
        [{ endDate: "2026-10-01" }, { endDate: "2026-12-20" }],
        today,
      ),
    ).toBe("2026-12-21");
  });

  it("si termina hoy, la siguiente empieza mañana", () => {
    expect(suggestedStartDate([{ endDate: today }], today)).toBe("2026-12-05");
  });
});
