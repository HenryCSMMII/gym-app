/**
 * CAPA: service. Historial de pagos y recibos.
 *
 * Cada membresía se paga completa y por adelantado al asignarla (un solo
 * pago). Si el dueño la cancela, su pago queda anulado (voidedAt) y su recibo,
 * marcado "VOID". Esta feature solo lee. Ver docs/adr/0006.
 */
import { err, ok, type Result } from "@/lib/result";

import * as repository from "./repository";
import type { PaymentRow, Receipt } from "./repository";

export type { PaymentRow, Receipt };

export type PaymentError = "NOT_FOUND";

export function getMemberPayments(memberId: string): Promise<PaymentRow[]> {
  return repository.findPaymentsByMemberId(memberId);
}

export async function getReceipt(
  paymentId: string,
): Promise<Result<Receipt, PaymentError>> {
  const receipt = await repository.findReceipt(paymentId);
  return receipt ? ok(receipt) : err("NOT_FOUND");
}
