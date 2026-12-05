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

// ── Parámetros de la lista /memberships (?view=&q=&page=) ─────────────────

export const MEMBERSHIPS_PAGE_SIZE = 15;

export const membershipViews = [
  "all",
  "active",
  "upcoming",
  "expired",
] as const;
export type MembershipView = (typeof membershipViews)[number];

/** Valores inválidos en la URL caen al valor por defecto (no rompen la página). */
export const membershipsQuerySchema = z.object({
  view: z.enum(membershipViews).catch("all"),
  q: z.string().trim().max(100).catch(""),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});

export type MembershipsQuery = z.output<typeof membershipsQuerySchema>;
