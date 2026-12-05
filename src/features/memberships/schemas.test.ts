import { describe, expect, it } from "vitest";

import { fieldErrorsOf } from "@/lib/action-state";

import { type MembershipFormField, membershipFormSchema } from "./schemas";

const planId = "cmx9rl52r000bucuqvvpa1nau";
const valid = { planId, startDate: "2026-12-04", pricePaid: "30" };

function fieldErrors(values: Record<string, string>) {
  const result = membershipFormSchema.safeParse(values);
  return result.success ? {} : fieldErrorsOf<MembershipFormField>(result.error);
}

describe("membershipFormSchema", () => {
  it("convierte el monto pagado a centavos", () => {
    expect(membershipFormSchema.parse(valid)).toEqual({
      planId,
      startDate: "2026-12-04",
      pricePaidCents: 3000,
    });
  });

  it("acepta pagar 0 (p. ej. una cortesía)", () => {
    expect(
      membershipFormSchema.parse({ ...valid, pricePaid: "0" }).pricePaidCents,
    ).toBe(0);
  });

  it("exige elegir un plan", () => {
    expect(fieldErrors({ ...valid, planId: "" }).planId).toEqual([
      "Choose a plan",
    ]);
  });

  it.each(["", "2026-02-30", "04/12/2026"])(
    "rechaza la fecha %j",
    (startDate) => {
      expect(fieldErrors({ ...valid, startDate }).startDate).toEqual([
        "Enter a valid start date",
      ]);
    },
  );

  it.each(["-5", "abc", "10.999"])("rechaza el monto %j", (pricePaid) => {
    expect(fieldErrors({ ...valid, pricePaid }).pricePaid).toBeDefined();
  });
});
