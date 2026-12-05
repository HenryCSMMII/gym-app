import { z } from "zod";

/**
 * CAPA: schemas. Contratos de datos de la feature plans (ver members/schemas.ts).
 */

export const planIdSchema = z.cuid({ message: "Invalid plan id" });

/**
 * Datos del formulario de plan. Llegan como strings (FormData) y salen
 * convertidos al formato del dominio: el precio en dólares ("35.50") se
 * transforma a centavos (3550) para evitar errores de redondeo.
 */
export const planFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Name is required")
      .max(60, "Name must be 60 characters or less"),
    price: z
      .string()
      .trim()
      .regex(/^\d{1,6}(\.\d{1,2})?$/, "Enter a price like 35 or 35.50"),
    durationDays: z
      .string()
      .trim()
      .regex(/^\d+$/, "Enter a whole number of days")
      .transform(Number)
      .pipe(
        z
          .number()
          .int()
          .min(1, "Duration must be at least 1 day")
          .max(3650, "Duration must be 3650 days or less"),
      ),
  })
  .transform(({ price, ...rest }) => ({
    ...rest,
    priceCents: Math.round(Number(price) * 100),
  }));

/** Nombres de los campos del formulario (para errores por campo). */
export type PlanFormField = keyof z.input<typeof planFormSchema>;

/** Datos de un plan ya validados: { name, priceCents, durationDays }. */
export type PlanInput = z.output<typeof planFormSchema>;
