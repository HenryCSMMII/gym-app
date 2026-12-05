"use server";

/**
 * CAPA: actions. Cobros y anulaciones.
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
import { formatCents } from "@/lib/format";

import {
  membershipIdSchema,
  type PaymentFormField,
  paymentFormSchema,
  paymentIdSchema,
  type VoidPaymentFormField,
  voidPaymentFormSchema,
} from "./schemas";
import * as service from "./service";
import type { PaymentError } from "./service";

export type PaymentFormState = FormState<PaymentFormField> & {
  /** Id del pago creado, para ofrecer el recibo. */
  paymentId?: string;
};
export type VoidPaymentFormState = FormState<VoidPaymentFormField>;

const errorMessages: Record<PaymentError, string> = {
  NOT_FOUND: "This payment or membership no longer exists.",
  NO_BALANCE: "This membership is already paid in full.",
  OVERPAYMENT: "That's more than the balance due.",
  ALREADY_VOIDED: "This payment was already voided.",
};

/** Lo que muestra saldos o ingresos: fichas, listas y dashboard. */
function revalidatePayments() {
  revalidatePath("/members", "layout");
  revalidatePath("/memberships");
  revalidatePath("/payments", "layout");
  revalidatePath("/reports");
  revalidatePath("/");
}

export async function recordPaymentAction(
  membershipId: string,
  _prev: PaymentFormState,
  formData: FormData,
): Promise<PaymentFormState> {
  const values = formDataToObject(formData);
  const auth = await authorize("payments:record");
  if (!auth.ok) return { status: "error", message: auth.message, values };

  const id = membershipIdSchema.safeParse(membershipId);
  if (!id.success) {
    return { status: "error", message: errorMessages.NOT_FOUND, values };
  }

  const parsed = paymentFormSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf<PaymentFormField>(parsed.error),
      values,
    };
  }

  const result = await service.recordPayment(
    id.data,
    parsed.data,
    auth.user.id,
  );
  if (!result.ok) {
    return result.error === "OVERPAYMENT"
      ? {
          status: "error",
          fieldErrors: { amount: [errorMessages.OVERPAYMENT] },
          values,
        }
      : { status: "error", message: errorMessages[result.error], values };
  }

  revalidatePayments();
  const { receiptNumber, balanceCents } = result.data;
  return {
    status: "success",
    paymentId: result.data.id,
    message:
      balanceCents > 0
        ? `Payment recorded (receipt #${receiptNumber}). Balance due: ${formatCents(balanceCents)}.`
        : `Payment recorded (receipt #${receiptNumber}). Paid in full.`,
  };
}

export async function voidPaymentAction(
  paymentId: string,
  _prev: VoidPaymentFormState,
  formData: FormData,
): Promise<VoidPaymentFormState> {
  const values = formDataToObject(formData);
  const auth = await authorize("payments:void");
  if (!auth.ok) return { status: "error", message: auth.message, values };

  const id = paymentIdSchema.safeParse(paymentId);
  if (!id.success) {
    return { status: "error", message: errorMessages.NOT_FOUND, values };
  }

  const parsed = voidPaymentFormSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf<VoidPaymentFormField>(parsed.error),
      values,
    };
  }

  const result = await service.voidPayment(
    id.data,
    parsed.data.reason,
    auth.user.id,
  );
  if (!result.ok) {
    return { status: "error", message: errorMessages[result.error], values };
  }

  revalidatePayments();
  return {
    status: "success",
    message: `Receipt #${result.data.receiptNumber} voided.`,
  };
}
