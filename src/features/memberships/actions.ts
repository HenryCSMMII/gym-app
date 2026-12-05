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
import { formatDate } from "@/lib/format";

import {
  type CancelMembershipFormField,
  cancelMembershipFormSchema,
  memberIdSchema,
  type MembershipFormField,
  membershipFormSchema,
  membershipIdSchema,
} from "./schemas";
import * as service from "./service";
import type { MembershipError } from "./service";

export type MembershipFormState = FormState<MembershipFormField> & {
  /** Id del pago creado, para ofrecer el recibo. */
  paymentId?: string;
};
export type CancelMembershipFormState = FormState<CancelMembershipFormField>;

const errorMessages: Record<MembershipError, string> = {
  MEMBER_NOT_FOUND: "This member no longer exists.",
  MEMBER_INACTIVE: "Reactivate this member before assigning a plan.",
  PLAN_NOT_FOUND: "This plan no longer exists.",
  PLAN_INACTIVE: "This plan is inactive. Choose another plan.",
  OVERLAPS:
    "These dates overlap another membership of this member. Choose a later start date.",
  NOT_FOUND: "This membership no longer exists.",
  ALREADY_CANCELLED: "This membership was already cancelled.",
};

/** Errores que se muestran junto a un campo concreto del formulario. */
const errorField: Partial<Record<MembershipError, MembershipFormField>> = {
  PLAN_NOT_FOUND: "planId",
  PLAN_INACTIVE: "planId",
  OVERLAPS: "startDate",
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
  revalidatePath("/reports");
  revalidatePath("/");
  const { planName, endDate, paymentId } = result.data;
  return {
    status: "success",
    paymentId: paymentId ?? undefined,
    message: `${planName} assigned until ${formatDate(fromIsoDate(endDate))}.`,
  };
}

/**
 * Cancela una membresía (solo el dueño), p. ej. si el cobro se registró mal.
 * No se borra: su pago queda anulado y se puede asignar de nuevo.
 */
export async function cancelMembershipAction(
  membershipId: string,
  _prev: CancelMembershipFormState,
  formData: FormData,
): Promise<CancelMembershipFormState> {
  const values = formDataToObject(formData);
  const auth = await authorize("memberships:cancel");
  if (!auth.ok) return { status: "error", message: auth.message, values };

  const id = membershipIdSchema.safeParse(membershipId);
  if (!id.success) {
    return { status: "error", message: errorMessages.NOT_FOUND, values };
  }

  const parsed = cancelMembershipFormSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf<CancelMembershipFormField>(parsed.error),
      values,
    };
  }

  const result = await service.cancelMembership(
    id.data,
    parsed.data.reason,
    auth.user.id,
  );
  if (!result.ok) {
    return { status: "error", message: errorMessages[result.error], values };
  }

  revalidatePath("/members", "layout");
  revalidatePath("/memberships");
  revalidatePath("/payments", "layout");
  revalidatePath("/check-in");
  revalidatePath("/reports");
  revalidatePath("/");
  return {
    status: "success",
    message: `${result.data.planName} membership cancelled. Its payment was voided.`,
  };
}
