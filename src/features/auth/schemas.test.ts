import { describe, expect, it } from "vitest";

import { loginSchema } from "./schemas";

describe("loginSchema", () => {
  it("normaliza el email (espacios y mayúsculas)", () => {
    const parsed = loginSchema.parse({
      email: "  Owner@Gym.COM ",
      password: "secret",
    });
    expect(parsed.email).toBe("owner@gym.com");
  });

  it("no recorta la contraseña", () => {
    const parsed = loginSchema.parse({
      email: "owner@gym.com",
      password: " with spaces ",
    });
    expect(parsed.password).toBe(" with spaces ");
  });

  it("rechaza un email inválido y una contraseña vacía", () => {
    const result = loginSchema.safeParse({ email: "nope", password: "" });
    expect(result.success).toBe(false);
    const fields = result.error?.issues.map((issue) => issue.path[0]);
    expect(fields).toEqual(expect.arrayContaining(["email", "password"]));
  });
});
