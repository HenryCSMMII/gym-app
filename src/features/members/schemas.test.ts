import { describe, expect, it } from "vitest";

import { fieldErrorsOf } from "@/lib/action-state";

import {
  type MemberFormField,
  memberFormSchema,
  membersQuerySchema,
} from "./schemas";
import { membersHref } from "./search-params";

const valid = {
  firstName: " Ana ",
  lastName: "Pérez",
  email: "  Ana.Perez@Example.COM ",
  phone: "",
};

function fieldErrors(values: Record<string, string | undefined>) {
  const result = memberFormSchema.safeParse(values);
  return result.success ? {} : fieldErrorsOf<MemberFormField>(result.error);
}

describe("memberFormSchema", () => {
  it("normaliza: recorta espacios, email en minúsculas y teléfono vacío → null", () => {
    expect(memberFormSchema.parse(valid)).toEqual({
      firstName: "Ana",
      lastName: "Pérez",
      email: "ana.perez@example.com",
      phone: null,
    });
  });

  it("el teléfono es opcional aunque el campo no venga", () => {
    const { phone, ...withoutPhone } = valid;
    void phone;
    expect(memberFormSchema.parse(withoutPhone).phone).toBeNull();
  });

  it.each(["+51 987 654 321", "(555) 123-4567", "5551234"])(
    "acepta el teléfono %j",
    (phone) => {
      expect(memberFormSchema.parse({ ...valid, phone }).phone).toBe(phone);
    },
  );

  it.each(["abc", "12", "555-CALL-NOW", "+51 987 654 321 999 999 9"])(
    "rechaza el teléfono %j",
    (phone) => {
      expect(fieldErrors({ ...valid, phone }).phone).toBeDefined();
    },
  );

  it.each(["", "ana", "ana@", "@example.com", "ana @example.com"])(
    "rechaza el email %j",
    (email) => {
      expect(fieldErrors({ ...valid, email }).email).toBeDefined();
    },
  );

  it("exige nombre y apellido", () => {
    const errors = fieldErrors({ ...valid, firstName: " ", lastName: "" });
    expect(errors.firstName).toEqual(["First name is required"]);
    expect(errors.lastName).toEqual(["Last name is required"]);
  });
});

describe("membersQuerySchema", () => {
  it("usa valores por defecto si no hay parámetros", () => {
    expect(membersQuerySchema.parse({})).toEqual({
      q: "",
      status: "all",
      page: 1,
    });
  });

  it("acepta parámetros válidos", () => {
    expect(
      membersQuerySchema.parse({ q: " ana ", status: "inactive", page: "3" }),
    ).toEqual({ q: "ana", status: "inactive", page: 3 });
  });

  it("ignora valores inválidos en la URL en vez de fallar", () => {
    expect(
      membersQuerySchema.parse({ status: "zzz", page: "-2", q: ["a", "b"] }),
    ).toEqual({ q: "", status: "all", page: 1 });
  });
});

describe("membersHref", () => {
  it("omite los valores por defecto", () => {
    expect(membersHref({ q: "", status: "all", page: 1 })).toBe("/members");
  });

  it("incluye solo lo necesario", () => {
    expect(membersHref({ q: "ana p", status: "active", page: 2 })).toBe(
      "/members?q=ana+p&status=active&page=2",
    );
  });
});
