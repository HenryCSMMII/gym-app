import { z } from "zod";

/**
 * CAPA: schemas. Contratos de datos de la feature payments.
 *
 * Los pagos se registran al asignar una membresía (feature memberships) y se
 * anulan al cancelarla: esta feature solo los muestra (historial y recibos).
 */

export const paymentIdSchema = z.cuid({ message: "Invalid payment id" });
export const memberIdSchema = z.cuid({ message: "Invalid member id" });
