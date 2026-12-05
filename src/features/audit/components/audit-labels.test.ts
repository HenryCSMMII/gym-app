import { describe, expect, it } from "vitest";

import { AUDIT_ACTIONS } from "@/lib/audit";

import {
  actionLabel,
  actionLabels,
  discountCents,
  formatAuditValue,
} from "./audit-labels";

describe("actionLabel", () => {
  it("toda acción registrada tiene un texto", () => {
    for (const action of AUDIT_ACTIONS) {
      expect(actionLabels[action]).toBeTruthy();
    }
  });

  it("una acción desconocida se muestra tal cual", () => {
    expect(actionLabel("plan.archived")).toBe("plan.archived");
  });
});

describe("formatAuditValue", () => {
  it.each([
    ["priceCents", 3500, "$35.00"],
    ["durationDays", 30, "30 days"],
    ["receiptNumber", 12, "#12"],
    ["startDate", "2026-12-04", "Dec 4, 2026"],
    ["method", "CARD", "Card"],
    ["role", "owner", "Owner"],
    ["phone", null, "—"],
    ["email", "ana@gym.test", "ana@gym.test"],
  ] as const)("%s: %s → %s", (field, value, expected) => {
    expect(formatAuditValue(field, value)).toBe(expected);
  });
});

describe("discountCents", () => {
  it("precio del plan menos lo cobrado", () => {
    expect(discountCents({ priceCents: 3000, listPriceCents: 3500 })).toBe(500);
  });

  it("0 si se cobró el precio del plan o faltan datos", () => {
    expect(discountCents({ priceCents: 3500, listPriceCents: 3500 })).toBe(0);
    expect(discountCents({ priceCents: 3500 })).toBe(0);
    expect(discountCents(undefined)).toBe(0);
  });
});
