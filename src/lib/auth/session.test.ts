import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "./server";
import { authorize, FORBIDDEN_MESSAGE, NOT_SIGNED_IN_MESSAGE } from "./session";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("./server", () => ({ auth: { api: { getSession: vi.fn() } } }));

const getSession = vi.mocked(auth.api.getSession);

function sessionFor(user: { role: string | null; banned?: boolean }) {
  return {
    session: {},
    user: {
      id: "u1",
      name: "Test User",
      email: "user@gym.test",
      banned: false,
      ...user,
    },
  } as unknown as Awaited<ReturnType<typeof auth.api.getSession>>;
}

describe("authorize (primera línea de cada Server Action)", () => {
  beforeEach(() => {
    getSession.mockReset();
  });

  it("rechaza si no hay sesión", async () => {
    getSession.mockResolvedValue(null);

    expect(await authorize("members:write")).toEqual({
      ok: false,
      message: NOT_SIGNED_IN_MESSAGE,
    });
  });

  it("rechaza a un usuario desactivado aunque su sesión exista", async () => {
    getSession.mockResolvedValue(sessionFor({ role: "owner", banned: true }));

    expect(await authorize("members:write")).toEqual({
      ok: false,
      message: NOT_SIGNED_IN_MESSAGE,
    });
  });

  it("rechaza a recepción en acciones del dueño (aunque llame la action directo)", async () => {
    getSession.mockResolvedValue(sessionFor({ role: "staff" }));

    for (const permission of [
      "plans:manage",
      "members:delete",
      "users:manage",
    ] as const) {
      expect(await authorize(permission)).toEqual({
        ok: false,
        message: FORBIDDEN_MESSAGE,
      });
    }
  });

  it("permite a recepción operar miembros y membresías", async () => {
    getSession.mockResolvedValue(sessionFor({ role: "staff" }));

    const result = await authorize("memberships:assign");
    expect(result).toEqual({
      ok: true,
      user: {
        id: "u1",
        name: "Test User",
        email: "user@gym.test",
        role: "staff",
      },
    });
  });

  it("un rol desconocido se trata como recepción", async () => {
    getSession.mockResolvedValue(sessionFor({ role: "admin" }));

    expect(await authorize("plans:manage")).toMatchObject({ ok: false });
    expect(await authorize("members:write")).toMatchObject({ ok: true });
  });
});
