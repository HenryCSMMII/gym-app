import { describe, expect, it } from "vitest";

import { fieldErrorsOf } from "@/lib/action-state";

import {
  cancelMembershipFormSchema,
  type MembershipFormField,
  membershipFormSchema,
  membershipsQuerySchema,
  parseMembershipsQuery,
} from "./schemas";
import { membershipsHref } from "./search-params";

const planId = "cmx9rl52r000bucuqvvpa1nau";
const valid = {
  planId,
  startDate: "2026-12-04",
  price: "30",
  method: "CASH",
};

function fieldErrors(values: Record<string, string>) {
  const result = membershipFormSchema.safeParse(values);
  return result.success ? {} : fieldErrorsOf<MembershipFormField>(result.error);
}

describe("membershipFormSchema", () => {
  it("convierte el precio a centavos y conserva el método", () => {
    expect(membershipFormSchema.parse(valid)).toEqual({
      planId,
      startDate: "2026-12-04",
      priceCents: 3000,
      method: "CASH",
    });
  });

  it("acepta precio 0 (cortesía)", () => {
    expect(
      membershipFormSchema.parse({ ...valid, price: "0" }).priceCents,
    ).toBe(0);
  });

  it("exige un método de pago conocido", () => {
    expect(fieldErrors({ ...valid, method: "BITCOIN" }).method).toEqual([
      "Choose a payment method.",
    ]);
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

  it.each(["-5", "abc", "10.999"])("rechaza el precio %j", (price) => {
    expect(fieldErrors({ ...valid, price }).price).toBeDefined();
  });
});

describe("cancelMembershipFormSchema", () => {
  it("exige un motivo y lo recorta", () => {
    expect(cancelMembershipFormSchema.safeParse({ reason: "ok" }).success).toBe(
      false,
    );
    expect(
      cancelMembershipFormSchema.parse({ reason: " Wrong method " }),
    ).toEqual({ reason: "Wrong method" });
  });
});

describe("membershipsQuerySchema y membershipsHref", () => {
  it("valores por defecto e inválidos caen a all / página 1", () => {
    expect(membershipsQuerySchema.parse({})).toEqual({
      view: "all",
      q: "",
      page: 1,
      plan: [],
      dir: "asc",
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

  it("lee filtros y orden, incluido un plan repetido (?plan=a&plan=b)", () => {
    const query = parseMembershipsQuery(
      new URLSearchParams(
        `plan=${planId}&plan=${planId}x&startFrom=2026-12-01&endTo=2026-02-30&minPrice=20&maxPrice=abc&sort=price&dir=desc`,
      ),
    );
    expect(query).toMatchObject({
      plan: [planId, `${planId}x`],
      startFrom: "2026-12-01",
      endTo: undefined, // fecha inexistente: se ignora
      minPrice: 20,
      maxPrice: undefined, // no es un número: se ignora
      sort: "price",
      dir: "desc",
    });
  });

  it("un id de plan inválido descarta el filtro de plan, no la página", () => {
    expect(
      parseMembershipsQuery(new URLSearchParams("plan=<script>")).plan,
    ).toEqual([]);
  });

  it("la URL incluye filtros y orden, y omite los vacíos", () => {
    expect(
      membershipsHref({
        view: "all",
        q: "",
        plan: [planId],
        endFrom: "2026-12-01",
        minPrice: 0,
        sort: "end",
        dir: "asc",
        page: 1,
      }),
    ).toBe(
      `/memberships?plan=${planId}&endFrom=2026-12-01&minPrice=0&sort=end&dir=asc`,
    );
  });
});
