import { describe, expect, it } from "vitest";

import { can, type Permission, toRole } from "./permissions";

describe("can", () => {
  const all: Permission[] = [
    "members:write",
    "members:delete",
    "memberships:assign",
    "payments:record",
    "payments:void",
    "checkins:record",
    "reports:view",
    "plans:manage",
    "users:manage",
  ];

  it("el dueño puede todo", () => {
    for (const permission of all) {
      expect(can("owner", permission)).toBe(true);
    }
  });

  it("recepción opera miembros, membresías, cobros, asistencia y reportes", () => {
    expect(can("staff", "members:write")).toBe(true);
    expect(can("staff", "memberships:assign")).toBe(true);
    expect(can("staff", "payments:record")).toBe(true);
    expect(can("staff", "checkins:record")).toBe(true);
    expect(can("staff", "reports:view")).toBe(true);
  });

  it("recepción no borra, no anula pagos, no gestiona planes ni usuarios", () => {
    expect(can("staff", "members:delete")).toBe(false);
    expect(can("staff", "payments:void")).toBe(false);
    expect(can("staff", "plans:manage")).toBe(false);
    expect(can("staff", "users:manage")).toBe(false);
  });
});

describe("toRole", () => {
  it("reconoce al dueño", () => {
    expect(toRole("owner")).toBe("owner");
  });

  it("cualquier otro valor cae al rol con menos privilegios", () => {
    expect(toRole("staff")).toBe("staff");
    expect(toRole("admin")).toBe("staff");
    expect(toRole("")).toBe("staff");
    expect(toRole(null)).toBe("staff");
    expect(toRole(undefined)).toBe("staff");
  });
});
