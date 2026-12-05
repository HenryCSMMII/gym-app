import { z } from "zod";

/**
 * CAPA: schemas. Contratos de datos de la feature checkins.
 */

export const memberIdSchema = z.cuid({ message: "Invalid member id" });

/** ?q= de /check-in. Un valor inválido cae a "" (no rompe la página). */
export const checkInQuerySchema = z.object({
  q: z.string().trim().max(100).catch(""),
});

export type CheckInQuery = z.output<typeof checkInQuerySchema>;
