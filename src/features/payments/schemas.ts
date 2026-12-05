import { z } from "zod";

import { dollarsToCentsSchema } from "@/lib/money";
import { paymentMethodSchema } from "@/lib/payment-methods";

/**
 * CAPA: schemas. Contratos de datos de la feature payments.
 */

export const paymentIdSchema = z.cuid({ message: "Invalid payment id" });
export const membershipIdSchema = z.cuid({ message: "Invalid membership id" });
export const memberIdSchema = z.cuid({ message: "Invalid member id" });

/** Cobro de (parte de) el saldo de una membresía. */
export const paymentFormSchema = z
  .object({
    amount: dollarsToCentsSchema().refine((cents) => cents > 0, {
      message: "Enter an amount greater than 0.",
    }),
    method: paymentMethodSchema,
    note: z
      .string()
      .trim()
      .max(200, { error: "Use at most 200 characters." })
      .optional()
      .transform((note) => note || undefined),
  })
  .transform(({ amount, ...rest }) => ({ ...rest, amountCents: amount }));

export type PaymentFormField = keyof z.input<typeof paymentFormSchema>;
/** { amountCents, method, note? } */
export type PaymentInput = z.output<typeof paymentFormSchema>;

/** Anulación de un pago (solo el dueño): siempre con motivo. */
export const voidPaymentFormSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, { error: "Explain why (at least 3 characters)." })
    .max(200, { error: "Use at most 200 characters." }),
});

export type VoidPaymentFormField = keyof z.input<typeof voidPaymentFormSchema>;
