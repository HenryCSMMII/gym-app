/**
 * CAPA: service. Reglas de negocio de los planes.
 *
 * - El nombre de un plan es único (sin distinguir mayúsculas).
 * - Un plan con membresías no se borra: se desactiva, para conservar el historial.
 * - Un plan inactivo no se ofrece para nuevas membresías (se aplicará en la
 *   feature memberships), pero las existentes no cambian.
 */
import { err, ok, type Result } from "@/lib/result";

import * as repository from "./repository";
import type { Plan } from "./repository";
import type { PlanInput } from "./schemas";

export type { Plan };

export type PlanError = "NOT_FOUND" | "NAME_TAKEN" | "HAS_MEMBERSHIPS";

export function listPlans(): Promise<Plan[]> {
  return repository.findAllPlans();
}

/**
 * Las funciones que modifican datos reciben `actorId`: quién hace el cambio
 * (de la sesión). Queda en la auditoría.
 */
export async function createPlan(
  input: PlanInput,
  actorId: string | null,
): Promise<Result<Plan, PlanError>> {
  if (await repository.findPlanByName(input.name)) {
    return err("NAME_TAKEN");
  }
  return ok(await repository.insertPlan(input, actorId));
}

export async function updatePlan(
  id: string,
  input: PlanInput,
  actorId: string | null,
): Promise<Result<Plan, PlanError>> {
  if (!(await repository.findPlanById(id))) {
    return err("NOT_FOUND");
  }
  if (await repository.findPlanByName(input.name, id)) {
    return err("NAME_TAKEN");
  }
  return ok(await repository.updatePlanById(id, input, actorId));
}

export async function setPlanActive(
  id: string,
  isActive: boolean,
  actorId: string | null,
): Promise<Result<Plan, PlanError>> {
  if (!(await repository.findPlanById(id))) {
    return err("NOT_FOUND");
  }
  return ok(await repository.updatePlanActive(id, isActive, actorId));
}

export async function deletePlan(
  id: string,
  actorId: string | null,
): Promise<Result<null, PlanError>> {
  const plan = await repository.findPlanById(id);
  if (!plan) {
    return err("NOT_FOUND");
  }
  if (plan.membershipCount > 0) {
    return err("HAS_MEMBERSHIPS");
  }
  await repository.deletePlanById(id, actorId);
  return ok(null);
}
