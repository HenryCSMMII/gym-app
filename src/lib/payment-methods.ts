/**
 * Métodos de pago (enum PaymentMethod de Prisma) y sus etiquetas en la UI.
 * Compartido: lo usan memberships (pago inicial) y payments (cobros, recibos).
 */
import { z } from "zod";

export const PAYMENT_METHODS = ["CASH", "CARD", "TRANSFER", "OTHER"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  CASH: "Cash",
  CARD: "Card",
  TRANSFER: "Bank transfer",
  OTHER: "Other",
};

export const paymentMethodSchema = z.enum(PAYMENT_METHODS, {
  error: "Choose a payment method.",
});
