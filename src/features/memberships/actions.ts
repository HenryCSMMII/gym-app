"use server";

/**
 * CAPA: actions. Puerta de entrada desde la UI: valida con Zod, llama al
 * service y traduce el resultado a mensajes para el usuario.
 * Cada función exportada es un endpoint POST público: primero se autoriza
 * (sesión + permiso del rol) y después se valida TODO.
 */
import { revalidatePath } from "next/cache";

import {
  fieldErrorsOf,
  type FormState,
  formDataToObject,
} from "@/lib/action-state";
import { authorize } from "@/lib/auth/session";
import { fromIsoDate } from "@/lib/dates";
import { formatCents, formatDate } from "@/lib/format";

import {
  memberIdSchema,
  type MembershipFormField,
  membershipFormSchema,
} from "./schemas";
import * as service from "./service";
import type { MembershipError } from "./service";

export type MembershipFormState = FormState<MembershipFormField>;

const errorMessages: Record<MembershipError, string> = {
  MEMBER_NOT_FOUND: "This member no longer exists.",
  MEMBER_INACTIVE: "Reactivate this member before assigning a plan.",
  PLAN_NOT_FOUND: "This plan no longer exists.",
  PLAN_INACTIVE: "This plan is inactive. Choose another plan.",
  OVERLAPS:
    "These dates overlap another membership of this member. Choose a later start date.",
  OVERPAYMENT: "Can't be more than the price.",
};

/** Errores que se muestran junto a un campo concreto del formulario. */
const errorField: Partial<Record<MembershipError, MembershipFormField>> = {
  PLAN_NOT_FOUND: "planId",
  PLAN_INACTIVE: "planId",
  OVERLAPS: "startDate",
  OVERPAYMENT: "amountPaid",
};

export async function assignMembershipAction(
  memberId: string,
  _prev: MembershipFormState,
  formData: FormData,
): Promise<MembershipFormState> {
  const values = formDataToObject(formData);
  const auth = await authorize("memberships:assign");
  if (!auth.ok) return { status: "error", message: auth.message, values };

  const id = memberIdSchema.safeParse(memberId);
  if (!id.success) {
    return { status: "error", message: errorMessages.MEMBER_NOT_FOUND, values };
  }

  const parsed = membershipFormSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf<MembershipFormField>(parsed.error),
      values,
    };
  }

  const result = await service.assignMembership(
    id.data,
    parsed.data,
    auth.user.id,
  );
  if (!result.ok) {
    const field = errorField[result.error];
    return field
      ? {
          status: "error",
          fieldErrors: { [field]: [errorMessages[result.error]] },
          values,
        }
      : { status: "error", message: errorMessages[result.error], values };
  }

  // La ficha y la lista de miembros, y el conteo de membresías en /plans.
  revalidatePath("/members", "layout");
  revalidatePath("/memberships");
  revalidatePath("/plans");
  const { planName, endDate, balanceCents } = result.data;
  const until = formatDate(fromIsoDate(endDate));
  return {
    status: "success",
    message:
      balanceCents > 0
        ? `${planName} assigned until ${until}. Balance due: ${formatCents(balanceCents)}.`
        : `${planName} assigned until ${until}.`,
  };
}
