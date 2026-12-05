import { beforeEach, describe, expect, it, vi } from "vitest";

import * as repository from "./repository";
import type { User } from "./repository";
import {
  createUser,
  resetUserPassword,
  setUserActive,
  setUserRole,
} from "./service";

// El service se testea sin base de datos: reemplazamos el repository por mocks.
vi.mock("./repository", () => ({
  findAllUsers: vi.fn(),
  findUserById: vi.fn(),
  findUserByEmail: vi.fn(),
  countActiveOwners: vi.fn(),
  insertUser: vi.fn(),
  updateUserRole: vi.fn(),
  updateUserActive: vi.fn(),
  updateUserPassword: vi.fn(),
}));

const repo = vi.mocked(repository);

const ACTOR = "actor_owner";

function user(overrides: Partial<User> = {}): User {
  return {
    id: "user_1",
    name: "Sam Staff",
    email: "sam@gym.test",
    role: "staff",
    isActive: true,
    createdAt: new Date("2026-12-01T12:00:00Z"),
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("createUser", () => {
  const input = {
    name: "Sam Staff",
    email: "sam@gym.test",
    role: "staff" as const,
    password: "long-enough-pass",
  };

  it("crea el usuario si el email está libre", async () => {
    repo.findUserByEmail.mockResolvedValue(null);
    repo.insertUser.mockResolvedValue(user());

    expect(await createUser(ACTOR, input)).toEqual({ ok: true, data: user() });
    expect(repo.insertUser).toHaveBeenCalledWith(input, ACTOR);
  });

  it("rechaza un email repetido", async () => {
    repo.findUserByEmail.mockResolvedValue(user());

    expect(await createUser(ACTOR, input)).toEqual({
      ok: false,
      error: "EMAIL_TAKEN",
    });
    expect(repo.insertUser).not.toHaveBeenCalled();
  });
});

describe("setUserRole", () => {
  it("cambia el rol de otro usuario", async () => {
    repo.findUserById.mockResolvedValue(user());
    repo.updateUserRole.mockResolvedValue(user({ role: "owner" }));

    const result = await setUserRole(ACTOR, "user_1", "owner");

    expect(result).toEqual({ ok: true, data: user({ role: "owner" }) });
    expect(repo.updateUserRole).toHaveBeenCalledWith("user_1", "owner", ACTOR);
  });

  it("nadie se cambia el rol a sí mismo", async () => {
    expect(await setUserRole(ACTOR, ACTOR, "staff")).toEqual({
      ok: false,
      error: "SELF",
    });
    expect(repo.updateUserRole).not.toHaveBeenCalled();
  });

  it("no deja al gimnasio sin dueños activos", async () => {
    repo.findUserById.mockResolvedValue(user({ role: "owner" }));
    repo.countActiveOwners.mockResolvedValue(1);

    expect(await setUserRole(ACTOR, "user_1", "staff")).toEqual({
      ok: false,
      error: "LAST_OWNER",
    });
  });

  it("permite pasar a recepción a un dueño si quedan otros", async () => {
    repo.findUserById.mockResolvedValue(user({ role: "owner" }));
    repo.countActiveOwners.mockResolvedValue(2);
    repo.updateUserRole.mockResolvedValue(user());

    expect(await setUserRole(ACTOR, "user_1", "staff")).toMatchObject({
      ok: true,
    });
  });

  it("devuelve NOT_FOUND si el usuario no existe", async () => {
    repo.findUserById.mockResolvedValue(null);

    expect(await setUserRole(ACTOR, "nope", "owner")).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
  });
});

describe("setUserActive", () => {
  it("desactiva a otro usuario", async () => {
    repo.findUserById.mockResolvedValue(user());
    repo.updateUserActive.mockResolvedValue(user({ isActive: false }));

    expect(await setUserActive(ACTOR, "user_1", false)).toEqual({
      ok: true,
      data: user({ isActive: false }),
    });
    expect(repo.updateUserActive).toHaveBeenCalledWith("user_1", false, ACTOR);
  });

  it("nadie se desactiva a sí mismo", async () => {
    expect(await setUserActive(ACTOR, ACTOR, false)).toEqual({
      ok: false,
      error: "SELF",
    });
  });

  it("no desactiva al último dueño activo", async () => {
    repo.findUserById.mockResolvedValue(user({ role: "owner" }));
    repo.countActiveOwners.mockResolvedValue(1);

    expect(await setUserActive(ACTOR, "user_1", false)).toEqual({
      ok: false,
      error: "LAST_OWNER",
    });
    expect(repo.updateUserActive).not.toHaveBeenCalled();
  });

  it("reactivar no necesita contar dueños", async () => {
    repo.findUserById.mockResolvedValue(
      user({ role: "owner", isActive: false }),
    );
    repo.updateUserActive.mockResolvedValue(user({ role: "owner" }));

    expect(await setUserActive(ACTOR, "user_1", true)).toMatchObject({
      ok: true,
    });
    expect(repo.countActiveOwners).not.toHaveBeenCalled();
  });
});

describe("resetUserPassword", () => {
  it("cambia la contraseña de otro usuario", async () => {
    repo.findUserById.mockResolvedValue(user());

    expect(
      await resetUserPassword(ACTOR, "user_1", "new-long-password"),
    ).toEqual({ ok: true, data: user() });
    expect(repo.updateUserPassword).toHaveBeenCalledWith(
      "user_1",
      "new-long-password",
      ACTOR,
    );
  });

  it("la propia contraseña no se cambia por aquí", async () => {
    expect(await resetUserPassword(ACTOR, ACTOR, "new-long-password")).toEqual({
      ok: false,
      error: "SELF",
    });
  });

  it("devuelve NOT_FOUND si el usuario no existe", async () => {
    repo.findUserById.mockResolvedValue(null);

    expect(await resetUserPassword(ACTOR, "nope", "new-long-password")).toEqual(
      { ok: false, error: "NOT_FOUND" },
    );
  });
});
