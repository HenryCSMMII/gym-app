import { describe, expect, it } from "vitest";

import { can, type Permission, toRole } from "./permissions";

describe("can", () => {
  const all: Permission[] = [
    "members:write",
    "members:delete",
    "memberships:assign",
    "memberships:cancel",
    "checkins:record",
    "reports:view",
    "plans:manage",
    "users:manage",
    "audit:view",
  ];

  it("el dueño puede todo", () => {
    for (const permission of all) {
      expect(can("owner", permission)).toBe(true);
    }
  });

  it("recepción opera miembros, membresías (con su cobro), asistencia y reportes", () => {
    expect(can("staff", "members:write")).toBe(true);
    expect(can("staff", "memberships:assign")).toBe(true);
    expect(can("staff", "checkins:record")).toBe(true);
    expect(can("staff", "reports:view")).toBe(true);
  });

  it("recepción no borra, no cancela membresías, no gestiona planes ni usuarios ni ve la auditoría", () => {
    expect(can("staff", "members:delete")).toBe(false);
    expect(can("staff", "memberships:cancel")).toBe(false);
    expect(can("staff", "plans:manage")).toBe(false);
    expect(can("staff", "users:manage")).toBe(false);
    expect(can("staff", "audit:view")).toBe(false);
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
