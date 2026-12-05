import { describe, expect, it } from "vitest";

import { fieldErrorsOf } from "@/lib/action-state";

import {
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
  amountPaid: "30",
  method: "CASH",
};

function fieldErrors(values: Record<string, string>) {
  const result = membershipFormSchema.safeParse(values);
  return result.success ? {} : fieldErrorsOf<MembershipFormField>(result.error);
}

describe("membershipFormSchema", () => {
  it("convierte precio y pago inicial a centavos", () => {
    expect(
      membershipFormSchema.parse({ ...valid, amountPaid: "12.50" }),
    ).toEqual({
      planId,
      startDate: "2026-12-04",
      priceCents: 3000,
      amountPaidCents: 1250,
      method: "CASH",
    });
  });

  it("acepta precio 0 (cortesía) y no pagar nada ahora", () => {
    expect(
      membershipFormSchema.parse({ ...valid, price: "0", amountPaid: "0" }),
    ).toMatchObject({ priceCents: 0, amountPaidCents: 0 });
    expect(
      membershipFormSchema.parse({ ...valid, amountPaid: "0" }),
    ).toMatchObject({ priceCents: 3000, amountPaidCents: 0 });
  });

  it("no permite pagar más que el precio", () => {
    expect(fieldErrors({ ...valid, amountPaid: "30.01" }).amountPaid).toEqual([
      "Can't be more than the price.",
    ]);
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

  it.each(["-5", "abc", "10.999"])("rechaza el monto %j", (amount) => {
    expect(fieldErrors({ ...valid, price: amount }).price).toBeDefined();
    expect(
      fieldErrors({ ...valid, amountPaid: amount }).amountPaid,
    ).toBeDefined();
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
