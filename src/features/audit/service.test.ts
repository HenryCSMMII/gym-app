import { beforeEach, describe, expect, it, vi } from "vitest";

import * as repository from "./repository";
import { getMemberHistory, listAuditEntries } from "./service";

// El service se testea sin base de datos: reemplazamos el repository por mocks.
vi.mock("./repository", () => ({
  findAuditEntries: vi.fn(),
  findAuditActorOptions: vi.fn(),
}));

const repo = vi.mocked(repository);

beforeEach(() => {
  vi.resetAllMocks();
  repo.findAuditEntries.mockResolvedValue({ entries: [], total: 0 });
  repo.findAuditActorOptions.mockResolvedValue([]);
});

describe("listAuditEntries", () => {
  it("convierte los días del gimnasio en instantes (hasta inclusive)", async () => {
    await listAuditEntries(
      { from: "2026-12-01", to: "2026-12-05", page: 1 },
      "America/New_York",
    );

    expect(repo.findAuditEntries).toHaveBeenCalledWith(
      expect.objectContaining({
        // Medianoche en Nueva York (UTC−5) del 1 y del 6 de diciembre.
        from: new Date("2026-12-01T05:00:00.000Z"),
        to: new Date("2026-12-06T05:00:00.000Z"),
      }),
      { skip: 0, take: 25 },
    );
  });

  it("pasa los filtros y pagina", async () => {
    repo.findAuditEntries.mockResolvedValue({ entries: [], total: 51 });

    const page = await listAuditEntries(
      { user: "u1", type: "plan", member: "m1", page: 3 },
      "UTC",
    );

    expect(repo.findAuditEntries).toHaveBeenCalledWith(
      {
        actorId: "u1",
        entityType: "plan",
        memberId: "m1",
        from: undefined,
        to: undefined,
      },
      { skip: 50, take: 25 },
    );
    expect(page).toMatchObject({ total: 51, page: 3, pageCount: 3 });
  });

  it("sin registros hay una página", async () => {
    const page = await listAuditEntries({ page: 1 }, "UTC");

    expect(page.pageCount).toBe(1);
  });
});

describe("getMemberHistory", () => {
  it("muestra los últimos cambios del miembro, sin sus entradas al gimnasio", async () => {
    await getMemberHistory("m1");

    expect(repo.findAuditEntries).toHaveBeenCalledWith(
      { memberId: "m1", excludeEntityTypes: ["checkin"] },
      { skip: 0, take: 10 },
    );
  });
});
