"use server";

/**
 * CAPA: actions. Puerta de entrada desde la UI: valida con Zod, llama al
 * service y traduce el resultado a mensajes para el usuario.
 * Cada función exportada es un endpoint POST público: primero se autoriza
 * (sesión + permiso del rol) y después se valida TODO.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  type ActionResult,
  type FormState,
  fieldErrorsOf,
  formDataToObject,
} from "@/lib/action-state";
import { authorize } from "@/lib/auth/session";

import { type PlanFormField, planFormSchema, planIdSchema } from "./schemas";
import * as service from "./service";
import type { PlanError } from "./service";

export type PlanFormState = FormState<PlanFormField>;

const PLANS_PATH = "/plans";

const errorMessages: Record<PlanError, string> = {
  NOT_FOUND: "This plan no longer exists.",
  NAME_TAKEN: "A plan with this name already exists.",
  HAS_MEMBERSHIPS:
    "This plan has memberships, so it can't be deleted. Deactivate it instead.",
};

async function savePlan(
  planId: string | null,
  formData: FormData,
): Promise<PlanFormState> {
  const values = formDataToObject(formData);
  const auth = await authorize("plans:manage");
  if (!auth.ok) return { status: "error", message: auth.message, values };

  const parsed = planFormSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf<PlanFormField>(parsed.error),
      values,
    };
  }

  const result = planId
    ? await service.updatePlan(planId, parsed.data, auth.user.id)
    : await service.createPlan(parsed.data, auth.user.id);

  if (!result.ok) {
    return result.error === "NAME_TAKEN"
      ? {
          status: "error",
          fieldErrors: { name: [errorMessages.NAME_TAKEN] },
          values,
        }
      : { status: "error", message: errorMessages[result.error], values };
  }

  revalidatePath(PLANS_PATH);
  return {
    status: "success",
    message: planId
      ? `Plan "${result.data.name}" updated.`
      : `Plan "${result.data.name}" created.`,
  };
}

export async function createPlanAction(
  _prev: PlanFormState,
  formData: FormData,
): Promise<PlanFormState> {
  return savePlan(null, formData);
}

export async function updatePlanAction(
  planId: string,
  _prev: PlanFormState,
  formData: FormData,
): Promise<PlanFormState> {
  const id = planIdSchema.safeParse(planId);
  if (!id.success) {
    return { status: "error", message: errorMessages.NOT_FOUND };
  }
  return savePlan(id.data, formData);
}

export async function setPlanActiveAction(
  planId: string,
  isActive: boolean,
): Promise<ActionResult> {
  const auth = await authorize("plans:manage");
  if (!auth.ok) return { ok: false, message: auth.message };

  const input = z
    .object({ id: planIdSchema, isActive: z.boolean() })
    .safeParse({ id: planId, isActive });
  if (!input.success) {
    return { ok: false, message: "Invalid request." };
  }

  const result = await service.setPlanActive(
    input.data.id,
    input.data.isActive,
    auth.user.id,
  );
  if (!result.ok) {
    return { ok: false, message: errorMessages[result.error] };
  }

  revalidatePath(PLANS_PATH);
  return {
    ok: true,
    message: `Plan "${result.data.name}" ${result.data.isActive ? "activated" : "deactivated"}.`,
  };
}

export async function deletePlanAction(planId: string): Promise<ActionResult> {
  const auth = await authorize("plans:manage");
  if (!auth.ok) return { ok: false, message: auth.message };

  const id = planIdSchema.safeParse(planId);
  if (!id.success) {
    return { ok: false, message: "Invalid request." };
  }

  const result = await service.deletePlan(id.data, auth.user.id);
  if (!result.ok) {
    return { ok: false, message: errorMessages[result.error] };
  }

  revalidatePath(PLANS_PATH);
  return { ok: true, message: "Plan deleted." };
}
