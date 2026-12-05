import { describe, expect, it } from "vitest";

import { exportParamsSchema, reportQuerySchema } from "./schemas";

describe("reportQuerySchema", () => {
  it("acepta YYYY-MM", () => {
    expect(reportQuerySchema.parse({ month: "2026-11" })).toEqual({
      month: "2026-11",
    });
  });

  it.each(["2026-13", "2026-1", "nov", ""])(
    "un mes inválido (%j) cae al mes actual",
    (month) => {
      expect(reportQuerySchema.parse({ month })).toEqual({
        month: undefined,
      });
    },
  );
});

describe("exportParamsSchema", () => {
  it("acepta un dataset con rango opcional", () => {
    expect(
      exportParamsSchema.parse({
        dataset: "payments",
        from: "2026-12-01",
        to: "2026-12-31",
      }),
    ).toEqual({ dataset: "payments", from: "2026-12-01", to: "2026-12-31" });
    expect(exportParamsSchema.parse({ dataset: "members" })).toEqual({
      dataset: "members",
    });
  });

  it("rechaza datasets desconocidos, fechas inválidas y rangos al revés", () => {
    expect(exportParamsSchema.safeParse({ dataset: "users" }).success).toBe(
      false,
    );
    expect(
      exportParamsSchema.safeParse({ dataset: "payments", from: "2026-02-30" })
        .success,
    ).toBe(false);
    expect(
      exportParamsSchema.safeParse({
        dataset: "payments",
        from: "2026-12-31",
        to: "2026-12-01",
      }).success,
    ).toBe(false);
  });
});
