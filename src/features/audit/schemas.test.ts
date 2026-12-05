import { describe, expect, it } from "vitest";

import { auditQuerySchema } from "./schemas";

describe("auditQuerySchema", () => {
  it("acepta filtros válidos", () => {
    expect(
      auditQuerySchema.parse({
        user: "u_abc-123",
        type: "membership",
        member: "cm4abcdefghijklmnopqrstuv",
        from: "2026-12-01",
        to: "2026-12-31",
        page: "2",
      }),
    ).toEqual({
      user: "u_abc-123",
      type: "membership",
      member: "cm4abcdefghijklmnopqrstuv",
      from: "2026-12-01",
      to: "2026-12-31",
      page: 2,
    });
  });

  it("ignora valores inválidos o vacíos en vez de romper la página", () => {
    expect(
      auditQuerySchema.parse({
        user: "",
        type: "payments",
        member: "not-a-cuid",
        from: "2026-13-01",
        to: ["2026-12-01", "2026-12-02"],
        page: "-3",
      }),
    ).toEqual({
      user: undefined,
      type: undefined,
      member: undefined,
      from: undefined,
      to: undefined,
      page: 1,
    });
  });

  it("intercambia las fechas si 'desde' es posterior a 'hasta'", () => {
    expect(
      auditQuerySchema.parse({ from: "2026-12-31", to: "2026-12-01" }),
    ).toMatchObject({ from: "2026-12-01", to: "2026-12-31" });
  });
});
