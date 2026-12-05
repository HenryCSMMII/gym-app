import { beforeEach, describe, expect, it, vi } from "vitest";

import * as repository from "./repository";
import type { Member } from "./repository";
import {
  createMember,
  deleteMember,
  getNewMemberStats,
  getMember,
  listMembers,
  setMemberStatus,
  updateMember,
} from "./service";

// El service se testea sin base de datos: reemplazamos el repository por mocks.
vi.mock("./repository", () => ({
  findMembers: vi.fn(),
  findMemberById: vi.fn(),
  findMemberByEmail: vi.fn(),
  insertMember: vi.fn(),
  updateMemberById: vi.fn(),
  updateMemberStatus: vi.fn(),
  deleteMemberById: vi.fn(),
  countMembersCreatedBetween: vi.fn(),
}));

const repo = vi.mocked(repository);
// Usuario que hace el cambio (queda en la auditoría).
const ACTOR = "user_owner";

const ana: Member = {
  id: "member_1",
  firstName: "Ana",
  lastName: "Pérez",
  email: "ana@example.com",
  phone: null,
  status: "ACTIVE",
  createdAt: new Date("2026-01-01T00:00:00Z"),
  membershipCount: 0,
};
const input = {
  firstName: "Ana",
  lastName: "Pérez",
  email: "ana@example.com",
  phone: null,
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("listMembers", () => {
  it("traduce página y filtro a skip/take y status", async () => {
    repo.findMembers.mockResolvedValue({ members: [ana], total: 23 });

    const page = await listMembers({ q: "ana", status: "inactive", page: 3 });

    expect(repo.findMembers).toHaveBeenCalledWith({
      text: "ana",
      status: "INACTIVE",
      skip: 20,
      take: 10,
    });
    expect(page).toEqual({ members: [ana], total: 23, page: 3, pageCount: 3 });
  });

  it("'all' no filtra por estado y siempre hay al menos 1 página", async () => {
    repo.findMembers.mockResolvedValue({ members: [], total: 0 });

    const page = await listMembers({ q: "", status: "all", page: 1 });

    expect(repo.findMembers).toHaveBeenCalledWith(
      expect.objectContaining({ status: null, skip: 0 }),
    );
    expect(page.pageCount).toBe(1);
  });
});

describe("getMember", () => {
  it("devuelve el miembro o NOT_FOUND", async () => {
    repo.findMemberById.mockResolvedValueOnce(ana).mockResolvedValueOnce(null);

    await expect(getMember(ana.id)).resolves.toEqual({ ok: true, data: ana });
    await expect(getMember("missing")).resolves.toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
  });
});

describe("createMember", () => {
  it("crea el miembro si el email está libre", async () => {
    repo.findMemberByEmail.mockResolvedValue(null);
    repo.insertMember.mockResolvedValue(ana);

    await expect(createMember(input, ACTOR)).resolves.toEqual({
      ok: true,
      data: ana,
    });
    expect(repo.insertMember).toHaveBeenCalledWith(input, ACTOR);
  });

  it("rechaza un email ya registrado", async () => {
    repo.findMemberByEmail.mockResolvedValue(ana);

    await expect(createMember(input, ACTOR)).resolves.toEqual({
      ok: false,
      error: "EMAIL_TAKEN",
    });
    expect(repo.insertMember).not.toHaveBeenCalled();
  });
});

describe("updateMember", () => {
  it("permite conservar su propio email (excluye su id al buscar duplicados)", async () => {
    repo.findMemberById.mockResolvedValue(ana);
    repo.findMemberByEmail.mockResolvedValue(null);
    repo.updateMemberById.mockResolvedValue(ana);

    expect((await updateMember(ana.id, input, ACTOR)).ok).toBe(true);
    expect(repo.findMemberByEmail).toHaveBeenCalledWith(ana.email, ana.id);
  });

  it("rechaza el email de otro miembro", async () => {
    repo.findMemberById.mockResolvedValue(ana);
    repo.findMemberByEmail.mockResolvedValue({ ...ana, id: "member_2" });

    await expect(updateMember(ana.id, input, ACTOR)).resolves.toEqual({
      ok: false,
      error: "EMAIL_TAKEN",
    });
  });

  it("devuelve NOT_FOUND si no existe", async () => {
    repo.findMemberById.mockResolvedValue(null);

    await expect(updateMember("missing", input, ACTOR)).resolves.toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
  });
});

describe("setMemberStatus", () => {
  it("cambia el estado de un miembro existente", async () => {
    repo.findMemberById.mockResolvedValue(ana);
    repo.updateMemberStatus.mockResolvedValue({ ...ana, status: "INACTIVE" });

    const result = await setMemberStatus(ana.id, "INACTIVE", ACTOR);

    expect(result.ok && result.data.status).toBe("INACTIVE");
  });
});

describe("deleteMember", () => {
  it("borra un miembro sin membresías", async () => {
    repo.findMemberById.mockResolvedValue(ana);

    await expect(deleteMember(ana.id, ACTOR)).resolves.toEqual({
      ok: true,
      data: null,
    });
    expect(repo.deleteMemberById).toHaveBeenCalledWith(ana.id, ACTOR);
  });

  it("no borra un miembro con membresías (hay que desactivarlo)", async () => {
    repo.findMemberById.mockResolvedValue({ ...ana, membershipCount: 2 });

    await expect(deleteMember(ana.id, ACTOR)).resolves.toEqual({
      ok: false,
      error: "HAS_MEMBERSHIPS",
    });
    expect(repo.deleteMemberById).not.toHaveBeenCalled();
  });
});

describe("getNewMemberStats", () => {
  it("cuenta altas del mes y del anterior en la zona del gimnasio", async () => {
    repo.countMembersCreatedBetween
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(5);

    const stats = await getNewMemberStats("2026-12-04", "America/Lima");

    expect(repo.countMembersCreatedBetween).toHaveBeenNthCalledWith(
      1,
      new Date("2026-12-01T05:00:00Z"),
      new Date("2027-01-01T05:00:00Z"),
    );
    expect(stats).toEqual({
      thisMonth: 3,
      lastMonth: 5,
      lastMonthStart: "2026-11-01",
    });
  });
});
