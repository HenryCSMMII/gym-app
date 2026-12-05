import { describe, expect, it } from "vitest";

import { auditLogData, diffChanges, entityTypeOf, hasChanges } from "./audit";

describe("diffChanges", () => {
  it("devuelve solo los campos que cambiaron, con su valor anterior y nuevo", () => {
    const changes = diffChanges(
      { firstName: "Ana", email: "ana@gym.test", phone: null },
      { firstName: "Ana", email: "ana.garcia@gym.test", phone: "555-0101" },
    );

    expect(changes).toEqual({
      email: { from: "ana@gym.test", to: "ana.garcia@gym.test" },
      phone: { from: null, to: "555-0101" },
    });
    expect(hasChanges(changes)).toBe(true);
  });

  it("sin diferencias devuelve un objeto vacío", () => {
    const changes = diffChanges({ priceCents: 3500 }, { priceCents: 3500 });

    expect(changes).toEqual({});
    expect(hasChanges(changes)).toBe(false);
  });
});

describe("entityTypeOf", () => {
  it("toma el tipo del prefijo de la acción", () => {
    expect(entityTypeOf("member.updated")).toBe("member");
    expect(entityTypeOf("user.password_reset")).toBe("user");
  });
});

describe("auditLogData", () => {
  it("arma la fila con el tipo de registro y el detalle", () => {
    expect(
      auditLogData({
        actorId: "u1",
        action: "plan.updated",
        entityId: "plan_1",
        entityLabel: "Monthly",
        changes: { priceCents: { from: 3500, to: 4000 } },
      }),
    ).toEqual({
      actorId: "u1",
      action: "plan.updated",
      entityType: "plan",
      entityId: "plan_1",
      entityLabel: "Monthly",
      memberId: null,
      details: { changes: { priceCents: { from: 3500, to: 4000 } } },
    });
  });

  it("sin detalle no guarda un objeto vacío", () => {
    expect(
      auditLogData({
        actorId: null,
        action: "user.password_reset",
        entityId: "u2",
        entityLabel: "Sam Staff",
      }).details,
    ).toBeUndefined();
  });
});
