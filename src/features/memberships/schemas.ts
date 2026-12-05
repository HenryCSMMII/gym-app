import { z } from "zod";

import { isIsoDate } from "@/lib/dates";
import { dollarsToCentsSchema } from "@/lib/money";

/**
 * CAPA: schemas. Contratos de datos de la feature memberships.
 */

export const memberIdSchema = z.cuid({ message: "Invalid member id" });

/** Formulario para asignar (o renovar) un plan a un miembro. */
export const membershipFormSchema = z
  .object({
    planId: z.cuid({ message: "Choose a plan" }),
    startDate: z
      .string()
      .trim()
      .refine(isIsoDate, { message: "Enter a valid start date" }),
    pricePaid: dollarsToCentsSchema(),
  })
  .transform(({ pricePaid, ...rest }) => ({
    ...rest,
    pricePaidCents: pricePaid,
  }));

export type MembershipFormField = keyof z.input<typeof membershipFormSchema>;

/** { planId, startDate: "YYYY-MM-DD", pricePaidCents } */
export type MembershipInput = z.output<typeof membershipFormSchema>;
