import { z } from "zod";

/**
 * Campo de formulario con un monto en dólares ("35" o "35.50") que se
 * convierte a centavos (3550). Rechaza negativos, comas y más de 2 decimales.
 */
export function dollarsToCentsSchema(
  message = "Enter an amount like 35 or 35.50",
) {
  return z
    .string()
    .trim()
    .regex(/^\d{1,6}(\.\d{1,2})?$/, message)
    .transform((value) => Math.round(Number(value) * 100));
}
