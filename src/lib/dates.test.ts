import { describe, expect, it } from "vitest";

import {
  addDays,
  daysBetween,
  fromIsoDate,
  isIsoDate,
  todayInTimeZone,
  toIsoDate,
} from "./dates";

describe("dates", () => {
  it("convierte entre Date (UTC) y YYYY-MM-DD", () => {
    expect(toIsoDate(fromIsoDate("2026-12-04"))).toBe("2026-12-04");
    expect(fromIsoDate("2026-12-04").toISOString()).toBe(
      "2026-12-04T00:00:00.000Z",
    );
  });

  it.each([
    ["2026-01-31", 1, "2026-02-01"],
    ["2026-12-31", 1, "2027-01-01"],
    ["2028-02-28", 1, "2028-02-29"], // año bisiesto
    ["2026-03-01", -1, "2026-02-28"],
    ["2026-01-01", 29, "2026-01-30"],
  ])("addDays(%s, %i) = %s", (iso, days, expected) => {
    expect(addDays(iso, days)).toBe(expected);
  });

  it("cuenta días entre fechas", () => {
    expect(daysBetween("2026-12-04", "2026-12-11")).toBe(7);
    expect(daysBetween("2026-12-11", "2026-12-04")).toBe(-7);
    expect(daysBetween("2026-12-04", "2026-12-04")).toBe(0);
  });

  it.each([
    ["2026-12-04", true],
    ["2026-02-30", false],
    ["2026-13-01", false],
    ["04/12/2026", false],
    ["", false],
  ])("isIsoDate(%j) = %s", (value, expected) => {
    expect(isIsoDate(value)).toBe(expected);
  });

  it("calcula 'hoy' según la zona horaria, no la del servidor", () => {
    // 4 de diciembre, 21:00 en Lima = 5 de diciembre, 02:00 UTC.
    const instant = new Date("2026-12-05T02:00:00Z");
    expect(todayInTimeZone("America/Lima", instant)).toBe("2026-12-04");
    expect(todayInTimeZone("UTC", instant)).toBe("2026-12-05");
  });
});
