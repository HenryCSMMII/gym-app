import { beforeEach, describe, expect, it, vi } from "vitest";

import * as repository from "./repository";
import type { Plan } from "./repository";
import { createPlan, deletePlan, setPlanActive, updatePlan } from "./service";

// El service se testea sin base de datos: reemplazamos el repository por mocks.
vi.mock("./repository", () => ({
  findAllPlans: vi.fn(),
  findPlanById: vi.fn(),
  findPlanByName: vi.fn(),
  insertPlan: vi.fn(),
  updatePlanById: vi.fn(),
  updatePlanActive: vi.fn(),
  deletePlanById: vi.fn(),
}));

const repo = vi.mocked(repository);
// Usuario que hace el cambio (queda en la auditoría).
const ACTOR = "user_owner";

const monthly: Plan = {
  id: "plan_1",
  name: "Monthly",
  priceCents: 3500,
  durationDays: 30,
  isActive: true,
  membershipCount: 0,
};
const input = { name: "Monthly", priceCents: 3500, durationDays: 30 };

beforeEach(() => {
  vi.resetAllMocks();
});

describe("createPlan", () => {
  it("crea el plan si el nombre está libre", async () => {
    repo.findPlanByName.mockResolvedValue(null);
    repo.insertPlan.mockResolvedValue(monthly);

    await expect(createPlan(input, ACTOR)).resolves.toEqual({
      ok: true,
      data: monthly,
    });
    expect(repo.insertPlan).toHaveBeenCalledWith(input, ACTOR);
  });

  it("rechaza un nombre que ya existe", async () => {
    repo.findPlanByName.mockResolvedValue(monthly);

    await expect(createPlan(input, ACTOR)).resolves.toEqual({
      ok: false,
      error: "NAME_TAKEN",
    });
    expect(repo.insertPlan).not.toHaveBeenCalled();
  });
});

describe("updatePlan", () => {
  it("devuelve NOT_FOUND si el plan no existe", async () => {
    repo.findPlanById.mockResolvedValue(null);

    await expect(updatePlan("missing", input, ACTOR)).resolves.toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
  });

  it("permite conservar su propio nombre (excluye su id al buscar duplicados)", async () => {
    repo.findPlanById.mockResolvedValue(monthly);
    repo.findPlanByName.mockResolvedValue(null);
    repo.updatePlanById.mockResolvedValue(monthly);

    const result = await updatePlan(monthly.id, input, ACTOR);

    expect(result.ok).toBe(true);
    expect(repo.findPlanByName).toHaveBeenCalledWith("Monthly", monthly.id);
  });

  it("rechaza el nombre de otro plan", async () => {
    repo.findPlanById.mockResolvedValue(monthly);
    repo.findPlanByName.mockResolvedValue({ ...monthly, id: "plan_2" });

    await expect(updatePlan(monthly.id, input, ACTOR)).resolves.toEqual({
      ok: false,
      error: "NAME_TAKEN",
    });
    expect(repo.updatePlanById).not.toHaveBeenCalled();
  });
});

describe("setPlanActive", () => {
  it("devuelve NOT_FOUND si el plan no existe", async () => {
    repo.findPlanById.mockResolvedValue(null);

    await expect(setPlanActive("missing", false, ACTOR)).resolves.toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
    expect(repo.updatePlanActive).not.toHaveBeenCalled();
  });
});

describe("deletePlan", () => {
  it("borra un plan sin membresías", async () => {
    repo.findPlanById.mockResolvedValue(monthly);

    await expect(deletePlan(monthly.id, ACTOR)).resolves.toEqual({
      ok: true,
      data: null,
    });
    expect(repo.deletePlanById).toHaveBeenCalledWith(monthly.id, ACTOR);
  });

  it("no borra un plan con membresías (hay que desactivarlo)", async () => {
    repo.findPlanById.mockResolvedValue({ ...monthly, membershipCount: 3 });

    await expect(deletePlan(monthly.id, ACTOR)).resolves.toEqual({
      ok: false,
      error: "HAS_MEMBERSHIPS",
    });
    expect(repo.deletePlanById).not.toHaveBeenCalled();
  });
});
