import { describe, expect, it } from "vitest";
import { fieldErrorsOf } from "@/lib/action-state";

import { type PlanFormField, planFormSchema } from "./schemas";

const valid = { name: "  Monthly  ", price: "35.50", durationDays: "30" };

function fieldErrors(values: Record<string, string>) {
  const result = planFormSchema.safeParse(values);
  return result.success ? {} : fieldErrorsOf<PlanFormField>(result.error);
}

describe("planFormSchema", () => {
  it("convierte el precio a centavos, la duración a número y recorta el nombre", () => {
    expect(planFormSchema.parse(valid)).toEqual({
      name: "Monthly",
      priceCents: 3550,
      durationDays: 30,
    });
  });

  it.each([
    ["35", 3500],
    ["0.1", 10],
    ["19.99", 1999],
    ["0", 0],
  ])("precio %s → %i centavos", (price, cents) => {
    expect(planFormSchema.parse({ ...valid, price }).priceCents).toBe(cents);
  });

  it.each(["", "abc", "-5", "10.999", "1,000", "1234567"])(
    "rechaza el precio %j",
    (price) => {
      expect(fieldErrors({ ...valid, price }).price).toBeDefined();
    },
  );

  it.each(["", "0", "1.5", "-1", "3651"])(
    "rechaza la duración %j",
    (durationDays) => {
      expect(
        fieldErrors({ ...valid, durationDays }).durationDays,
      ).toBeDefined();
    },
  );

  it("exige un nombre", () => {
    expect(fieldErrors({ ...valid, name: "   " }).name).toEqual([
      "Name is required",
    ]);
  });
});
