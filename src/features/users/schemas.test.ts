import { describe, expect, it } from "vitest";

import { passwordFormSchema, userFormSchema, userIdSchema } from "./schemas";

const valid = {
  name: "  Sam Staff ",
  email: " Sam@Gym.COM ",
  role: "staff",
  password: "long-enough-pass",
};

describe("userFormSchema", () => {
  it("normaliza nombre y email", () => {
    const parsed = userFormSchema.parse(valid);
    expect(parsed).toEqual({
      name: "Sam Staff",
      email: "sam@gym.com",
      role: "staff",
      password: "long-enough-pass",
    });
  });

  it("exige una contraseña de al menos 12 caracteres", () => {
    const result = userFormSchema.safeParse({ ...valid, password: "short" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["password"]);
  });

  it("rechaza roles desconocidos", () => {
    expect(userFormSchema.safeParse({ ...valid, role: "admin" }).success).toBe(
      false,
    );
  });
});

describe("passwordFormSchema", () => {
  it("no recorta la contraseña", () => {
    expect(
      passwordFormSchema.parse({ password: " spaces count " }).password,
    ).toBe(" spaces count ");
  });
});

describe("userIdSchema", () => {
  it("acepta ids de Better Auth y rechaza otros caracteres", () => {
    expect(userIdSchema.safeParse("aB3_x-9").success).toBe(true);
    expect(userIdSchema.safeParse("").success).toBe(false);
    expect(userIdSchema.safeParse("a b").success).toBe(false);
  });
});
