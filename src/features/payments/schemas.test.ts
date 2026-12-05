import { describe, expect, it } from "vitest";

import { paymentFormSchema, voidPaymentFormSchema } from "./schemas";

describe("paymentFormSchema", () => {
  it("convierte el monto a centavos y descarta una nota vacía", () => {
    expect(
      paymentFormSchema.parse({ amount: "12.5", method: "CASH", note: "  " }),
    ).toEqual({ amountCents: 1250, method: "CASH", note: undefined });
  });

  it("conserva la nota recortada", () => {
    expect(
      paymentFormSchema.parse({
        amount: "10",
        method: "TRANSFER",
        note: " Ref 123 ",
      }).note,
    ).toBe("Ref 123");
  });

  it.each(["0", "0.00", "-5", "abc"])("rechaza el monto %j", (amount) => {
    expect(
      paymentFormSchema.safeParse({ amount, method: "CASH" }).success,
    ).toBe(false);
  });

  it("rechaza métodos desconocidos", () => {
    expect(
      paymentFormSchema.safeParse({ amount: "10", method: "CHEQUE" }).success,
    ).toBe(false);
  });
});

describe("voidPaymentFormSchema", () => {
  it("exige un motivo", () => {
    expect(voidPaymentFormSchema.safeParse({ reason: " " }).success).toBe(
      false,
    );
    expect(voidPaymentFormSchema.parse({ reason: " Wrong amount " })).toEqual({
      reason: "Wrong amount",
    });
  });
});
