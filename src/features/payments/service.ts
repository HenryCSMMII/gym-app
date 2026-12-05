/**
 * CAPA: service. Reglas de negocio de los cobros.
 *
 * - Saldo de una membresía = precio acordado − pagos no anulados.
 * - Un cobro es > 0 y como máximo el saldo pendiente (no se paga de más).
 * - Los pagos no se borran: se anulan con un motivo (solo el dueño; eso lo
 *   comprueba la action). Un pago anulado deja de contar para el saldo y no
 *   se puede anular dos veces.
 *
 * `actorId` es el usuario que hace la operación (sale de la sesión).
 */
import { err, ok, type Result } from "@/lib/result";

import * as repository from "./repository";
import type { MembershipPayments, PaymentRow, Receipt } from "./repository";
import type { PaymentInput } from "./schemas";

export type { MembershipPayments, PaymentRow, Receipt };

export type PaymentError =
  "NOT_FOUND" | "NO_BALANCE" | "OVERPAYMENT" | "ALREADY_VOIDED";

export function getMemberPayments(
  memberId: string,
): Promise<MembershipPayments[] | null> {
  return repository.findPaymentsByMemberId(memberId);
}

export async function recordPayment(
  membershipId: string,
  input: PaymentInput,
  actorId: string,
): Promise<
  Result<
    { id: string; receiptNumber: number; balanceCents: number },
    PaymentError
  >
> {
  const membership = await repository.findMembershipBalance(membershipId);
  if (!membership) return err("NOT_FOUND");

  const balanceCents = membership.priceCents - membership.paidCents;
  if (balanceCents <= 0) return err("NO_BALANCE");
  if (input.amountCents > balanceCents) return err("OVERPAYMENT");

  const payment = await repository.insertPayment({
    membershipId,
    ...input,
    recordedById: actorId,
  });
  return ok({ ...payment, balanceCents: balanceCents - input.amountCents });
}

export async function voidPayment(
  paymentId: string,
  reason: string,
  actorId: string,
): Promise<Result<{ receiptNumber: number }, PaymentError>> {
  const payment = await repository.findPaymentStatus(paymentId);
  if (!payment) return err("NOT_FOUND");
  if (payment.voided) return err("ALREADY_VOIDED");

  await repository.markPaymentVoided(paymentId, reason, actorId);
  return ok({ receiptNumber: payment.receiptNumber });
}

export async function getReceipt(
  paymentId: string,
): Promise<Result<Receipt, PaymentError>> {
  const receipt = await repository.findReceipt(paymentId);
  return receipt ? ok(receipt) : err("NOT_FOUND");
}
