import { describe, expect, it } from "vitest";

import { fieldErrorsOf } from "@/lib/action-state";

import {
  type MembershipFormField,
  membershipFormSchema,
  membershipsQuerySchema,
} from "./schemas";
import { membershipsHref } from "./search-params";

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

describe("membershipsQuerySchema y membershipsHref", () => {
  it("valores por defecto e inválidos caen a all / página 1", () => {
    expect(membershipsQuerySchema.parse({})).toEqual({
      view: "all",
      q: "",
      page: 1,
    });
    expect(
      membershipsQuerySchema.parse({ view: "zzz", page: "0" }),
    ).toMatchObject({ view: "all", page: 1 });
  });

  it("construye URLs sin valores por defecto", () => {
    expect(membershipsHref({ view: "all", q: "", page: 1 })).toBe(
      "/memberships",
    );
    expect(membershipsHref({ view: "expired", q: "ana", page: 2 })).toBe(
      "/memberships?view=expired&q=ana&page=2",
    );
  });
});
