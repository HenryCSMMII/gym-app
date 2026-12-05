import { describe, expect, it } from "vitest";

import { paymentIdSchema } from "./schemas";

describe("paymentIdSchema", () => {
  it("acepta cuids (también los creados por la migración de datos)", () => {
    expect(paymentIdSchema.safeParse("cmx9rl52r000bucuqvvpa1nau").success).toBe(
      true,
    );
    expect(paymentIdSchema.safeParse("c0123456789abcdef01234567").success).toBe(
      true,
    );
  });

  it("rechaza otros valores", () => {
    expect(paymentIdSchema.safeParse("1; DROP TABLE").success).toBe(false);
    expect(paymentIdSchema.safeParse("").success).toBe(false);
  });
});
